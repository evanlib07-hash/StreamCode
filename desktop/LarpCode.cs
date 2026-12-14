using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Larp Code")]
[assembly: AssemblyProduct("Larp Code")]
[assembly: AssemblyVersion("2.1.0.0")]
[assembly: AssemblyFileVersion("2.1.0.0")]

internal static class Launcher
{
    public static readonly string Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Larp Code");

    public static string Folder()
    {
        // Installed beside the launcher, or two levels below it under desktop/bin.
        var dir = new DirectoryInfo(AppDomain.CurrentDomain.BaseDirectory);
        for (int depth = 0; depth <= 2 && dir != null; depth++, dir = dir.Parent)
            if (File.Exists(Path.Combine(dir.FullName, "Start Larp Code.cmd")) &&
                File.Exists(Path.Combine(dir.FullName, "studio.mjs"))) return dir.FullName;
        throw new FileNotFoundException("The app folder is incomplete. Reinstall Larp Code or rebuild the desktop app from the project folder.");
    }

    public static bool WebLink(string value, out Uri uri)
    {
        return Uri.TryCreate(value, UriKind.Absolute, out uri) &&
            (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps) &&
            uri.UserInfo.Length == 0;
    }

    public static bool LocalLink(Uri uri)
    {
        return uri != null && uri.Scheme == "http" && uri.Host == "127.0.0.1" &&
            uri.Port >= 1024 && uri.UserInfo.Length == 0 &&
            (uri.AbsolutePath == "/" || uri.AbsolutePath == "/styles" ||
             uri.AbsolutePath == "/stream-lab" || uri.AbsolutePath == "/display");
    }

    public static Uri Launch(Action<string> report)
    {
        var options = new ProcessStartInfo {
            FileName = Path.Combine(Environment.SystemDirectory, "cmd.exe"),
            Arguments = "/d /s /c \"\".\\Start Larp Code.cmd\" --no-open\"",
            WorkingDirectory = Folder(),
            RedirectStandardOutput = true, RedirectStandardError = true,
            UseShellExecute = false, CreateNoWindow = true
        };
        Uri ready = null;
        using (var proc = new Process { StartInfo = options }) {
            proc.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e) {
                if (String.IsNullOrEmpty(e.Data)) return;
                if (e.Data.StartsWith("Downloading a private")) report("Installing the private Node.js runtime…");
                if (e.Data.StartsWith("Installing @openai/codex")) report("Installing Codex for this app…");
                if (e.Data.StartsWith("Codex ")) report("Connecting to the local workspace…");
                var result = Regex.Match(e.Data, @"^(?:Reusing Larp Code at |Larp Code ready at )(http://127\.0\.0\.1:\d{4,5}/)$");
                if (result.Success) ready = new Uri(result.Groups[1].Value);
            };
            // Do not log or show arbitrary text emitted by account or package tools.
            proc.ErrorDataReceived += delegate { };
            proc.Start();
            proc.BeginOutputReadLine();
            proc.BeginErrorReadLine();
            if (!proc.WaitForExit(300000))
                throw new TimeoutException("Setup is taking longer than expected. Check your connection and retry once it finishes.");
            proc.WaitForExit();
            if (proc.ExitCode != 0 || !LocalLink(ready))
                throw new ApplicationException("Couldn't start the workspace. Check your connection and try again. For details, run Start Larp Code.cmd from the installed folder.");
        }
        return new Uri(ready, "/?stream=1&view=stack");
    }

    public static void VerifyHealth(Uri uri)
    {
        if (!LocalLink(uri)) throw new Exception("Expected a local Larp Code address.");
        var req = (HttpWebRequest)WebRequest.Create(new Uri(uri, "/health"));
        req.Proxy = null;
        req.AllowAutoRedirect = false;
        req.Timeout = req.ReadWriteTimeout = 5000;
        using (var res = (HttpWebResponse)req.GetResponse())
        using (var reader = new StreamReader(res.GetResponseStream())) {
            var buffer = new char[1024];
            int n = reader.ReadBlock(buffer, 0, buffer.Length);
            if (n < buffer.Length && res.StatusCode == HttpStatusCode.OK) {
                var value = new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(new string(buffer, 0, n));
                object app;
                if (value != null && value.TryGetValue("app", out app) && "larp-code".Equals(app)) return;
            }
        }
        throw new Exception("The local server didn't identify itself as Larp Code.");
    }

    public static void OpenExternal(Uri uri)
    {
        try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true }); }
        catch { MessageBox.Show("Choose a default web browser in Windows Settings to open this link.", "Larp Code"); }
    }
}

internal sealed class Workspace : Form
{
    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr h, int attribute, ref int value, int size);

    private readonly Label status = new Label();
    private readonly Button retry = new Button();
    private readonly TableLayoutPanel splash = new TableLayoutPanel();
    private readonly bool verify;
    private readonly Uri requested;
    private Uri target;
    private WebView2 view;
    private Rectangle restoreBounds;
    private FormWindowState restoreState;
    private bool fullScreen;
    private readonly System.Windows.Forms.Timer watchdog = new System.Windows.Forms.Timer();
    public int ExitCode { get; private set; }

    public Workspace(Uri requested, bool verify)
    {
        this.requested = requested;
        this.verify = verify;
        Text = requested == null || requested.AbsolutePath == "/" ? "Larp Code" :
            (requested.AbsolutePath == "/display" ? "Stream preview  ·  Larp Code" : "Stack replay  ·  Larp Code");
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(9, 10, 14);
        ForeColor = Color.WhiteSmoke;
        Font = new Font("Segoe UI", 10);
        StartPosition = FormStartPosition.CenterScreen;
        var area = Screen.FromPoint(Cursor.Position).WorkingArea;
        MinimumSize = new Size(Math.Min(840, area.Width), Math.Min(560, area.Height));
        // Keep restore bounds relative to the monitor. A physical-pixel cap made the
        // web content too narrow on high-DPI screens even when space was available.
        Size = new Size((int)(area.Width * .92), (int)(area.Height * .92));
        if (!verify) WindowState = FormWindowState.Maximized;
        if (verify) {
            Opacity = 0;
            ShowInTaskbar = false;
            ExitCode = 1;
            watchdog.Interval = 30000;
            watchdog.Tick += delegate { Close(); };
            watchdog.Start();
        }
        splash.Dock = DockStyle.Fill;
        splash.ColumnCount = 1;
        splash.RowCount = 5;
        splash.RowStyles.Add(new RowStyle(SizeType.Percent, 50));
        for (int i=0; i<3; i++) splash.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        splash.RowStyles.Add(new RowStyle(SizeType.Percent, 50));
        var title = new Label { Text = "Larp Code", Font = new Font("Segoe UI", 23, FontStyle.Bold),
            AutoSize = true, Anchor = AnchorStyles.None, Margin = new Padding(0,0,0,10) };
        status.AutoSize = true;
        status.Anchor = AnchorStyles.None;
        status.TextAlign = ContentAlignment.MiddleCenter;
        status.ForeColor = Color.FromArgb(177, 186, 203);
        status.MaximumSize = new Size(560, 0);
        retry.Text = "Try again";
        retry.ForeColor = Color.Black;
        retry.BackColor = Color.White;
        retry.FlatStyle = FlatStyle.Flat;
        retry.AutoSize = true;
        retry.Padding = new Padding(16, 5, 16, 5);
        retry.Margin = new Padding(0, 20, 0, 0);
        retry.Anchor = AnchorStyles.None;
        retry.Click += delegate { LoadWorkspace(); };
        splash.Controls.Add(title, 0, 1);
        splash.Controls.Add(status, 0, 2);
        splash.Controls.Add(retry, 0, 3);
        Controls.Add(splash);
        Shown += delegate {
            // Some shortcuts provide an initial window state after construction.
            if (!verify) WindowState = FormWindowState.Maximized;
            LoadWorkspace();
        };
        FormClosed += delegate { watchdog.Dispose(); };
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        int dark = 1;
        DwmSetWindowAttribute(Handle, 20, ref dark, 4);
    }

    public void BringBack()
    {
        if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
        Show();
        Activate();
        if (view != null) view.Focus();
    }

    private void SetFullScreen(bool enabled)
    {
        if (enabled == fullScreen) return;
        fullScreen = enabled;
        if (enabled) {
            restoreState = WindowState;
            restoreBounds = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            var screen = Screen.FromControl(this).Bounds;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = screen;
        } else {
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = restoreBounds;
            WindowState = restoreState;
        }
    }

    private void Failure(string error)
    {
        if (IsDisposed || Disposing) return;
        if (verify) { ExitCode=1; Close(); return; }
        SetFullScreen(false);
        status.Text = error;
        retry.Visible = true;
        splash.Visible = true;
        splash.BringToFront();
    }

    private bool SameApp(Uri link)
    {
        return Launcher.LocalLink(link) && target != null && target.Port == link.Port;
    }

    private void Route(string url, bool user)
    {
        Uri uri;
        if (!Launcher.WebLink(url, out uri)) return;
        if (SameApp(uri)) {
            BeginInvoke(new Action(delegate {
                if (IsDisposed) return;
                if (uri.AbsolutePath == "/" && Owner is Workspace) {
                    // Apply only the selected view, leaving the main chat and drafts intact.
                    var parent = (Workspace)Owner;
                    var style = Regex.Match(uri.Query, @"^\?(?:stream=1&)?view=([a-z0-9_-]{1,40})(?:&stream=1)?$");
                    if (style.Success) {
                        ApplyStyle(parent, style.Groups[1].Value);
                        return;
                    }
                }
                new Workspace(uri, false).Show(this);
            }));
            return;
        }
        bool auth = uri.Scheme == "https" &&
            (uri.Host == "auth.openai.com" || uri.Host == "auth0.openai.com" || uri.Host == "chatgpt.com");
        if (user || auth) BeginInvoke(new Action(delegate { Launcher.OpenExternal(uri); }));
    }

    private async void ApplyStyle(Workspace parent, string style)
    {
        try {
            await parent.view.CoreWebView2.ExecuteScriptAsync("window.dispatchEvent(new CustomEvent('larp:stream-view',{detail:'" + style + "'}))");
            if (!parent.IsDisposed) parent.BringBack();
            Close();
        } catch { Failure("Couldn't apply the style. Try the appearance menu in your main window."); }
    }

    private void Wire(CoreWebView2 web)
    {
        web.Settings.AreHostObjectsAllowed = false;
        web.Settings.IsWebMessageEnabled = false;
        web.Settings.IsStatusBarEnabled = false;
        web.Settings.IsBuiltInErrorPageEnabled = false;
        web.Settings.IsGeneralAutofillEnabled = false;
        web.Settings.IsPasswordAutosaveEnabled = false;
        web.NewWindowRequested += delegate(object sender, CoreWebView2NewWindowRequestedEventArgs e) {
            e.Handled = true;
            if (!verify) Route(e.Uri, e.IsUserInitiated);
        };
        web.NavigationStarting += delegate(object sender, CoreWebView2NavigationStartingEventArgs e) {
            Uri dest;
            if (Launcher.WebLink(e.Uri, out dest) && SameApp(dest)) return;
            e.Cancel = true;
            if (!verify && e.IsUserInitiated) Route(e.Uri, true);
        };
        web.PermissionRequested += delegate(object sender, CoreWebView2PermissionRequestedEventArgs e) {
            Uri site;
            bool media = e.PermissionKind == CoreWebView2PermissionKind.Camera ||
                e.PermissionKind == CoreWebView2PermissionKind.Microphone;
            // WebView2 shows its own consent prompt and screen picker. Never grant
            // camera or mic automatically, even for previously approved origins.
            if (verify || !Launcher.WebLink(e.Uri, out site) || !SameApp(site) || !media)
                e.State = CoreWebView2PermissionState.Deny;
            else {
                e.SavesInProfile = false;
                e.State = CoreWebView2PermissionState.Default;
            }
        };
        web.DownloadStarting += delegate(object sender, CoreWebView2DownloadStartingEventArgs e) { e.Cancel = true; };
        web.ContainsFullScreenElementChanged += delegate { SetFullScreen(web.ContainsFullScreenElement); };
        web.WindowCloseRequested += delegate { BeginInvoke(new Action(Close)); };
        web.NavigationCompleted += async delegate(object sender, CoreWebView2NavigationCompletedEventArgs e) {
            if (IsDisposed || view == null || view.IsDisposed || web != view.CoreWebView2) return;
            if (!e.IsSuccess) {
                if (e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                    Failure("The workspace stopped responding. Retry to reconnect.");
                return;
            }
            if (verify) {
                try {
                    string ok = await web.ExecuteScriptAsync("Boolean((document.querySelector('#prompt') || document.querySelector('.lc-header')) && document.body.innerText.length > 8)");
                    ExitCode = ok == "true" ? 0 : 2;
                } catch { ExitCode=3; }
                BeginInvoke(new Action(Close));
            } else {
                splash.Visible = false;
                view.Focus();
            }
        };
    }

    private async void LoadWorkspace()
    {
        retry.Visible = false;
        status.Text = "Opening your workspace…";
        try {
            if (view != null) { view.Dispose(); view=null; }
            var progress = new Progress<string>(text => { if(!IsDisposed) status.Text = text; });
            if (String.IsNullOrEmpty(CoreWebView2Environment.GetAvailableBrowserVersionString()))
                throw new WebView2RuntimeNotFoundException();
            target = requested ?? await Task.Run(() => Launcher.Launch(((IProgress<string>)progress).Report));
            if (IsDisposed) return;
            await Task.Run(() => Launcher.VerifyHealth(target));
            if (IsDisposed) return;
            var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Launcher.Data,"WebView2"));
            if (IsDisposed) return;
            view = new WebView2 { Dock=DockStyle.Fill, DefaultBackgroundColor=BackColor };
            Controls.Add(view);
            splash.BringToFront();
            view.KeyDown += delegate(object sender, KeyEventArgs e) {
                if (e.KeyCode == Keys.F11) { e.Handled=true; SetFullScreen(!fullScreen); }
                if (e.KeyCode == Keys.Escape && fullScreen) SetFullScreen(false);
            };
            await view.EnsureCoreWebView2Async(environment);
            if (IsDisposed) return;
            Wire(view.CoreWebView2);
            view.Source=target;
        } catch (WebView2RuntimeNotFoundException) {
            Failure("Microsoft Edge WebView2 Runtime is required. Install the Evergreen Runtime from Microsoft, then retry.");
        } catch (WebException) {
            Failure("Couldn’t connect to the local Larp Code service. Retry once the service is ready.");
        } catch (Exception ex) {
            Failure(ex is ApplicationException || ex is TimeoutException || ex is FileNotFoundException ?
                ex.Message : "Larp Code couldn’t open. Check the installation and WebView2 Runtime. (" + ex.GetType().Name + ")");
        }
    }
}

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        bool check = args.Length==1 && args[0]=="--check";
        bool verify = args.Length==2 && args[0]=="--verify";
        try {
            if (check) {
                Launcher.Folder();
                return String.IsNullOrEmpty(CoreWebView2Environment.GetAvailableBrowserVersionString()) ? 1 : 0;
            }
            Uri address = null;
            if (args.Length > 0 && (!verify && args.Length != 1 ||
                !Launcher.WebLink(args[args.Length - 1],out address) || !Launcher.LocalLink(address))) return 4;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            if (verify) {
                using (var probe = new Workspace(address, true)) {
                    Application.Run(probe);
                    return probe.ExitCode;
                }
            }
            const string single = @"Local\LarpCode.Desktop.2";
            bool first;
            using (var wake = new EventWaitHandle(false, EventResetMode.AutoReset, single+".Activate"))
            using (var mutex = new Mutex(true, single, out first)) {
                if (!first) { wake.Set(); return 0; }
                using (var window = new Workspace(address,false))
                using (var poll = new System.Windows.Forms.Timer {Interval=240}) {
                    poll.Tick += delegate { if (wake.WaitOne(0)) window.BringBack(); };
                    poll.Start();
                    Application.Run(window);
                    return window.ExitCode;
                }
            }
        } catch (Exception error) {
            if (!verify && !check) MessageBox.Show("Couldn’t start Larp Code. Reinstall the app and verify the Microsoft WebView2 Runtime is present.\n\n"+error.GetType().Name, "Larp Code");
            return 1;
        }
    }
}

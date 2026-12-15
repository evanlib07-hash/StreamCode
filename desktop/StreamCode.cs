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

[assembly: AssemblyTitle("Stream Code")]
[assembly: AssemblyProduct("Stream Code")]
[assembly: AssemblyVersion("2.3.0.0")]
[assembly: AssemblyFileVersion("2.3.0.0")]

internal static class Launcher
{
    private static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    public static readonly string Data = Path.Combine(Local, "Stream Code");
    public static readonly string LegacyData = Path.Combine(Local, "Larp Code");
    public static bool MigrationPending { get { return !Directory.Exists(Data) && Directory.Exists(LegacyData); } }

    public static string Folder()
    {
        // Installed beside the launcher, or two levels below it under desktop/bin.
        var dir = new DirectoryInfo(AppDomain.CurrentDomain.BaseDirectory);
        for (int depth = 0; depth <= 2 && dir != null; depth++, dir = dir.Parent)
            if (File.Exists(Path.Combine(dir.FullName, "Start Stream Code.cmd")) &&
                File.Exists(Path.Combine(dir.FullName, "studio.mjs"))) return dir.FullName;
        throw new FileNotFoundException("The app folder is incomplete. Reinstall Stream Code or rebuild the desktop app from the project folder.");
    }

    public static bool WebLink(string value, out Uri uri)
    {
        return Uri.TryCreate(value, UriKind.Absolute, out uri) &&
            (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps) &&
            uri.UserInfo.Length == 0;
    }

    public static bool LocalLink(Uri uri)
    {
        if (uri == null || uri.Scheme != "http" || uri.Host != "127.0.0.1" ||
            uri.Port < 1024 || uri.UserInfo.Length != 0) return false;
        if (uri.AbsolutePath == "/preview") {
            // The fragment identifies a private BroadcastChannel, never a game URL.
            Guid channel;
            return uri.OriginalString == uri.AbsoluteUri &&
                uri.Query == "?view=sidecar&float=1" && uri.Fragment.Length == 37 &&
                Guid.TryParseExact(uri.Fragment.Substring(1), "D", out channel);
        }
        return uri.AbsolutePath == "/" || uri.AbsolutePath == "/styles" ||
            uri.AbsolutePath == "/stream-lab";
    }

    public static bool PreviewPath(Uri uri)
    {
        return uri.IsLoopback && uri.AbsolutePath == "/preview";
    }

    public static Uri Launch(Action<string> report)
    {
        var options = new ProcessStartInfo {
            FileName = Path.Combine(Environment.SystemDirectory, "cmd.exe"),
            Arguments = "/d /s /c \"\".\\Start Stream Code.cmd\" --no-open\"",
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
                var result = Regex.Match(e.Data, @"^(?:Reusing Stream Code at |Stream Code ready at )(http://127\.0\.0\.1:\d{4,5}/)$");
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
                throw new ApplicationException("Couldn't start the workspace. Check your connection and try again. For details, run Start Stream Code.cmd from the installed folder.");
        }
        return new Uri(ready, "/?stream=1");
    }

    public static void VerifyHealth(Uri uri)
    {
        if (!LocalLink(uri)) throw new Exception("Expected a local Stream Code address.");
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
                if (value != null && value.TryGetValue("app", out app) && "stream-code".Equals(app)) return;
            }
        }
        throw new Exception("The local server didn't identify itself as Stream Code.");
    }

    public static void OpenExternal(Uri uri)
    {
        try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true }); }
        catch { MessageBox.Show("Choose a default web browser in Windows Settings to open this link.", "Stream Code"); }
    }
}

// Use logical dimensions and fractions of the remaining working area. A window
// parked at the right edge stays there after a DPI, taskbar or resolution change.
internal sealed class WindowLayout
{
    public string Display { get; set; }
    public double Width { get; set; }
    public double Height { get; set; }
    public double Left { get; set; }
    public double Top { get; set; }
    public bool Maximized { get; set; }
    public bool Unpinned { get; set; }

    public static WindowLayout Read(string path)
    {
        try {
            // The splash opens before the launcher copies the old profile.
            if (path != null && Launcher.MigrationPending)
                path = Path.Combine(Launcher.LegacyData, Path.GetFileName(path));
            if (path != null && File.Exists(path) && new FileInfo(path).Length <= 4096) {
                var saved = new JavaScriptSerializer().Deserialize<WindowLayout>(File.ReadAllText(path));
                if (saved != null && saved.Width > 0 && saved.Width <= 65536 &&
                    saved.Height > 0 && saved.Height <= 65536 &&
                    saved.Left >= 0 && saved.Left <= 1 && saved.Top >= 0 && saved.Top <= 1)
                    return saved;
            }
        } catch (Exception) { /* A missing or damaged preference must never prevent launch. */ }
        return new WindowLayout { Left = .5, Top = .5 };
    }

    public void Save(string path)
    {
        try {
            // Closing a failed or interrupted first launch must not preempt migration.
            if (!Directory.Exists(Launcher.Data)) return;
            File.WriteAllText(path, new JavaScriptSerializer().Serialize(this));
        } catch (Exception) { /* The profile may be read-only. */ }
    }

    public Screen FindScreen()
    {
        foreach (var screen in Screen.AllScreens)
            if (screen.DeviceName == Display) return screen;
        return Screen.FromPoint(Cursor.Position);
    }

    public Rectangle Fit(Rectangle area, double scale, Size minimum)
    {
        int width = Math.Min(area.Width, Math.Max(minimum.Width,
            (int)Math.Round(Width == 0 ? area.Width * .90 : Width * scale)));
        int height = Math.Min(area.Height, Math.Max(minimum.Height,
            (int)Math.Round(Height == 0 ? area.Height * .90 : Height * scale)));
        return new Rectangle(area.X + (int)Math.Round(Left * (area.Width - width)),
            area.Y + (int)Math.Round(Top * (area.Height - height)), width, height);
    }
}

internal sealed class Workspace : Form
{
    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr h, int attribute, ref int value, int size);
    [DllImport("user32.dll")]
    private static extern uint GetDpiForWindow(IntPtr h);
    [StructLayout(LayoutKind.Sequential)]
    private struct NativeRect { public int Left, Top, Right, Bottom; }

    private readonly Label status = new Label();
    private readonly Button retry = new Button();
    private readonly TableLayoutPanel splash = new TableLayoutPanel();
    private readonly bool verify;
    private readonly bool floating;
    private Workspace floatingWindow;
    private readonly Uri requested;
    private Uri target;
    private WebView2 view;
    private readonly string layoutPath;
    private WindowLayout beforeFullScreen;
    private bool fullScreen { get { return beforeFullScreen != null; } }
    private bool maximized;
    private readonly System.Windows.Forms.Timer watchdog = new System.Windows.Forms.Timer();
    public int ExitCode { get; private set; }

    public Workspace(Uri requested, bool verify) : this(requested, verify, false) { }

    private Workspace(Uri requested, bool verify, bool floating)
    {
        this.requested = requested;
        this.verify = verify;
        this.floating = floating;
        Text = floating ? "Game preview  ·  Stream Code" :
            requested == null || requested.AbsolutePath == "/" ? "Stream Code" :
            "Main replay  ·  Stream Code";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(9, 10, 14);
        ForeColor = Color.WhiteSmoke;
        Font = new Font("Segoe UI", 10);
        if (!verify) layoutPath = Path.Combine(Launcher.Data,
            floating ? "floating-window.json" :
            requested == null || requested.AbsolutePath == "/" ? "window.json" :
            "replay-window.json");
        var initial = WindowLayout.Read(layoutPath);
        if (floating) {
            FormBorderStyle = FormBorderStyle.SizableToolWindow;
            MinimizeBox = MaximizeBox = false;
            ShowInTaskbar = false;
            TopMost = !initial.Unpinned;
            initial.Maximized = false;
            if (initial.Width == 0) {
                initial.Width = 640;
                initial.Height = 440;
                initial.Left = .97;
                initial.Top = .05;
            }
        }
        StartPosition = FormStartPosition.Manual;
        // Create the handle on the right display before querying its actual DPI.
        Bounds = initial.Fit(initial.FindScreen().WorkingArea, 1, Size.Empty);
        Load += delegate { RestoreLayout(initial); FitStatus(); };
        Resize += delegate {
            if (!fullScreen && WindowState != FormWindowState.Minimized) {
                maximized = WindowState == FormWindowState.Maximized;
                FitStatus();
            }
        };
        FormClosing += delegate(object sender, FormClosingEventArgs e) {
            if (!verify && !e.Cancel) (beforeFullScreen ?? CaptureLayout()).Save(layoutPath);
        };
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
        var title = new Label { Text = "Stream Code", Font = new Font("Segoe UI", 23, FontStyle.Bold),
            AutoSize = true, Anchor = AnchorStyles.None, Margin = new Padding(0,0,0,10) };
        status.AutoSize = true;
        status.Anchor = AnchorStyles.None;
        status.TextAlign = ContentAlignment.MiddleCenter;
        status.ForeColor = Color.FromArgb(177, 186, 203);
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
        if (floating) AddPinBar();
        Shown += delegate {
            // Shell shortcuts can override the initial show state.
            if (initial.Maximized && WindowState == FormWindowState.Normal)
                WindowState = FormWindowState.Maximized;
            LoadWorkspace();
        };
        FormClosed += delegate {
            watchdog.Dispose();
            if (floatingWindow != null && !floatingWindow.IsDisposed) floatingWindow.Close();
        };
    }

    private void AddPinBar()
    {
        var bar = new TableLayoutPanel {
            Dock = DockStyle.Top, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink,
            ColumnCount = 2, RowCount = 1, BackColor = Color.FromArgb(20, 23, 28),
            Padding = new Padding(10, 2, 10, 2), Font = new Font("Segoe UI", 9)
        };
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        var label = new Label {
            Text = "Main",
            AutoSize = true, Anchor = AnchorStyles.Left, ForeColor = Color.FromArgb(177, 186, 203)
        };
        var pin = new CheckBox {
            Text = "Always on &top", Checked = TopMost, AutoSize = true, Anchor = AnchorStyles.Right,
            AccessibleName = "Always on top", UseVisualStyleBackColor = false
        };
        pin.CheckedChanged += delegate { TopMost = pin.Checked; };
        bar.Controls.Add(label, 0, 0);
        bar.Controls.Add(pin, 1, 0);
        Controls.Add(bar);
    }

    protected override bool ShowWithoutActivation { get { return floating; } }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        int dark = 1;
        DwmSetWindowAttribute(Handle, 20, ref dark, 4);
    }

    public void BringBack()
    {
        if (WindowState == FormWindowState.Minimized)
            WindowState = maximized && !fullScreen ? FormWindowState.Maximized : FormWindowState.Normal;
        Show();
        Activate();
        if (view != null) view.Focus();
    }

    private double WindowScale()
    {
        try { return Math.Max(1, GetDpiForWindow(Handle) / 96.0); }
        catch (EntryPointNotFoundException) { using (var g = CreateGraphics()) return g.DpiX / 96.0; }
    }

    private void SetMinimum(Rectangle area, double scale)
    {
        MinimumSize = new Size(Math.Min(area.Width, (int)Math.Round((floating ? 340 : 420) * scale)),
            Math.Min(area.Height, (int)Math.Round((floating ? 320 : 360) * scale)));
    }

    private void FitStatus()
    {
        status.MaximumSize = new Size(Math.Max(1, Math.Min(560, ClientSize.Width - 48)), 0);
    }

    private WindowLayout CaptureLayout()
    {
        var display = Screen.FromHandle(Handle);
        var area = display.WorkingArea;
        var normal = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        double scale = WindowScale();
        return new WindowLayout {
            Unpinned = floating && !TopMost,
            Display = display.DeviceName, Maximized = WindowState == FormWindowState.Maximized ||
                (WindowState == FormWindowState.Minimized && maximized),
            Width = normal.Width / scale, Height = normal.Height / scale,
            Left = normal.Width >= area.Width ? .5 :
                Math.Max(0, Math.Min(1, (normal.X - area.X) / (double)(area.Width - normal.Width))),
            Top = normal.Height >= area.Height ? .5 :
                Math.Max(0, Math.Min(1, (normal.Y - area.Y) / (double)(area.Height - normal.Height)))
        };
    }

    private void RestoreLayout(WindowLayout layout)
    {
        WindowState = FormWindowState.Normal;
        var display = layout.FindScreen();
        var area = display.WorkingArea;
        if (Screen.FromHandle(Handle).DeviceName != display.DeviceName)
            Bounds = layout.Fit(area, 1, Size.Empty);
        double scale = WindowScale();
        SetMinimum(area, scale);
        Bounds = layout.Fit(area, scale, MinimumSize);
        if (layout.Maximized) WindowState = FormWindowState.Maximized;
    }

    protected override void WndProc(ref Message message)
    {
        const int WM_DPICHANGED = 0x02E0;
        base.WndProc(ref message);
        if (message.Msg != WM_DPICHANGED || message.LParam == IntPtr.Zero || IsDisposed) return;
        var r = (NativeRect)message.GetLParam(typeof(NativeRect));
        var suggested = Rectangle.FromLTRB(r.Left, r.Top, r.Right, r.Bottom);
        var screen = Screen.FromRectangle(suggested);
        SetMinimum(screen.WorkingArea, (message.WParam.ToInt64() & 0xffff) / 96.0);
        if (WindowState == FormWindowState.Normal) Bounds = fullScreen ? screen.Bounds : suggested;
    }

    private void SetFullScreen(bool enabled)
    {
        if (floating || enabled == fullScreen) return;
        if (enabled) {
            beforeFullScreen = CaptureLayout();
            var screen = Screen.FromControl(this).Bounds;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = screen;
        } else {
            var restore = beforeFullScreen;
            beforeFullScreen = null;
            FormBorderStyle = FormBorderStyle.Sizable;
            RestoreLayout(restore);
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

    private bool CanOpenPreview(CoreWebView2 web, CoreWebView2NewWindowRequestedEventArgs e)
    {
        Uri page, source;
        if (!e.IsUserInitiated || !Launcher.WebLink(web.Source, out page) || !SameApp(page) ||
            (page.AbsolutePath != "/" && page.AbsolutePath != "/styles" &&
             page.AbsolutePath != "/stream-lab")) return false;
        try {
            // An embedded game must not be able to launch its own native window.
            var frame = e.OriginalSourceFrameInfo;
            return frame != null && Launcher.WebLink(frame.Source, out source) &&
                SameApp(source) && source.AbsolutePath == page.AbsolutePath;
        } catch (NotImplementedException) { return false; }
        catch (COMException) { return false; }
    }

    private void ShowFloating(Uri uri)
    {
        if (IsDisposed || Disposing || verify || floating || !SameApp(uri) || !Launcher.PreviewPath(uri)) return;
        if (Owner is Workspace) {
            ((Workspace)Owner).ShowFloating(uri);
            return;
        }
        if (floatingWindow != null && !floatingWindow.IsDisposed) {
            // Uri.Equals ignores fragments, which can identify different previews.
            if (floatingWindow.requested.AbsoluteUri == uri.AbsoluteUri) {
                floatingWindow.BringBack();
                return;
            }
            floatingWindow.Close();
        }
        var preview = new Workspace(uri, false, true);
        floatingWindow = preview;
        preview.FormClosed += delegate {
            if (floatingWindow == preview) floatingWindow = null;
        };
        // An owned form hides when the main window is minimized. Keep this
        // window independent and close it explicitly with the main form.
        preview.Show();
    }

    private void Route(string url, bool user)
    {
        Uri uri;
        if (!Launcher.WebLink(url, out uri) || Launcher.PreviewPath(uri)) return;
        if (SameApp(uri)) {
            BeginInvoke(new Action(delegate {
                if (IsDisposed) return;
                if (uri.AbsolutePath == "/" && uri.Query == "?stream=1" && Owner is Workspace) {
                    // Return to Main without reloading its chat or unsent draft.
                    OpenMain((Workspace)Owner);
                    return;
                }
                new Workspace(uri, false).Show(this);
            }));
            return;
        }
        bool auth = uri.Scheme == "https" &&
            (uri.Host == "auth.openai.com" || uri.Host == "auth0.openai.com" || uri.Host == "chatgpt.com");
        if (user || auth) BeginInvoke(new Action(delegate { Launcher.OpenExternal(uri); }));
    }

    private async void OpenMain(Workspace parent)
    {
        try {
            await parent.view.CoreWebView2.ExecuteScriptAsync("window.dispatchEvent(new Event('larp:open-main'))");
            if (!parent.IsDisposed) parent.BringBack();
            Close();
        } catch { Failure("Couldn't return to Main. Open the workspace from your chat window."); }
    }

    private void Wire(CoreWebView2 web)
    {
        web.Settings.AreHostObjectsAllowed = false;
        web.Settings.IsWebMessageEnabled = false;
        web.Settings.IsStatusBarEnabled = false;
        web.Settings.IsBuiltInErrorPageEnabled = false;
        web.Settings.IsGeneralAutofillEnabled = false;
        web.Settings.IsPasswordAutosaveEnabled = false;
        bool preview = Launcher.PreviewPath(target);
        if (preview) {
            web.Settings.AreDefaultContextMenusEnabled = false;
            web.FrameNavigationStarting += delegate(object sender, CoreWebView2NavigationStartingEventArgs e) {
                if (e.Uri == "about:blank") return;
                Uri game;
                e.Cancel = !Launcher.WebLink(e.Uri, out game) || game.Scheme != "http" ||
                    (game.Host != "127.0.0.1" && game.Host != "localhost") ||
                    game.Port < 1024 || game.Port == target.Port;
            };
        }
        web.NewWindowRequested += delegate(object sender, CoreWebView2NewWindowRequestedEventArgs e) {
            e.Handled = true;
            if (verify || preview) return;
            Uri dest;
            if (Launcher.WebLink(e.Uri, out dest) && Launcher.PreviewPath(dest)) {
                if (SameApp(dest) && CanOpenPreview(web, e))
                    BeginInvoke(new Action(delegate { ShowFloating(dest); }));
                return;
            }
            Route(e.Uri, e.IsUserInitiated);
        };
        web.NavigationStarting += delegate(object sender, CoreWebView2NavigationStartingEventArgs e) {
            Uri dest;
            if (preview) {
                // Keep project content in the sandboxed frame, including on redirects.
                e.Cancel = !Launcher.WebLink(e.Uri, out dest) || dest.AbsoluteUri != target.AbsoluteUri;
                return;
            }
            if (Launcher.WebLink(e.Uri, out dest) && SameApp(dest) && !Launcher.PreviewPath(dest)) return;
            e.Cancel = true;
            if (!verify && e.IsUserInitiated) Route(e.Uri, true);
        };
        web.PermissionRequested += delegate(object sender, CoreWebView2PermissionRequestedEventArgs e) {
            Uri site;
            bool media = e.PermissionKind == CoreWebView2PermissionKind.Camera ||
                e.PermissionKind == CoreWebView2PermissionKind.Microphone;
            // WebView2 shows its own consent prompt and screen picker. Never grant
            // camera or mic automatically, even for previously approved origins.
            if (verify || preview || !Launcher.WebLink(e.Uri, out site) || !SameApp(site) || !media)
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
                    string ok = await web.ExecuteScriptAsync(preview ?
                        "Boolean(document.querySelector('#preview'))" :
                        "Boolean((document.querySelector('#prompt') || document.querySelector('.lc-header')) && document.body.innerText.length > 8)");
                    ExitCode = ok == "true" ? 0 : 2;
                } catch { ExitCode=3; }
                BeginInvoke(new Action(Close));
            } else {
                splash.Visible = false;
                if (!floating) view.Focus();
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
            // A direct URL bypasses the launcher. Don't let WebView2 create a
            // blank profile before the launcher has copied the existing one.
            if (Launcher.MigrationPending)
                throw new ApplicationException("Open Stream Code from the Start menu first to import your settings.");
            var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Launcher.Data,"WebView2"));
            if (IsDisposed) return;
            view = new WebView2 { Dock=DockStyle.Fill, DefaultBackgroundColor=BackColor };
            Controls.Add(view);
            if (floating) view.BringToFront(); // Dock the top pin bar before filling the remaining space.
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
            Failure("Couldn’t connect to the local Stream Code service. Retry once the service is ready.");
        } catch (Exception ex) {
            Failure(ex is ApplicationException || ex is TimeoutException || ex is FileNotFoundException ?
                ex.Message : "Stream Code couldn’t open. Check the installation and WebView2 Runtime. (" + ex.GetType().Name + ")");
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
                !Launcher.WebLink(args[args.Length - 1],out address) || !Launcher.LocalLink(address) ||
                (!verify && Launcher.PreviewPath(address)))) return 4;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            if (verify) {
                using (var probe = new Workspace(address, true)) {
                    Application.Run(probe);
                    return probe.ExitCode;
                }
            }
            const string single = @"Local\StreamCode.Desktop.2";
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
            if (!verify && !check) MessageBox.Show("Couldn’t start Stream Code. Reinstall the app and verify the Microsoft WebView2 Runtime is present.\n\n"+error.GetType().Name, "Stream Code");
            return 1;
        }
    }
}

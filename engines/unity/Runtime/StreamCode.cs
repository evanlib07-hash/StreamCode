using System.Runtime.InteropServices;
using UnityEngine;

// Nothing in a scene has to reference this package, so keep it in stripped builds.
[assembly: UnityEngine.Scripting.AlwaysLinkAssembly]

namespace StreamCode
{
    public static class StreamCode
    {
        static bool hooked;
        public static event System.Action DemoRequested;
        public static bool IsDemo { get; private set; }
        public static bool Visible { get; private set; } = true;
        public static float PixelRatio { get; private set; } = 1f;
        public static event System.Action DemoStopped;
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern void SC_Mark(string name, float x, float y, float w, float h, string shape);
        [DllImport("__Internal")] static extern void SC_Unmark(string name);
        [DllImport("__Internal")] static extern void SC_Init(string receiver);
        [DllImport("__Internal")] static extern void SC_Log(string message, string stack, int type);
#else
        static void SC_Mark(string n,float x,float y,float w,float h,string s) { }
        static void SC_Unmark(string name) { }
        static void SC_Init(string r) { }
        static void SC_Log(string m,string s,int t) { }
#endif
        public static void Unmark(string name) => SC_Unmark(name);
        public static void Mark(string name, Renderer target, Camera cam = null, string shape = "ellipse") { if (target) Mark(name, target.bounds, cam, shape); }
        public static void Mark(string name, Collider target, Camera cam = null, string shape = "ellipse") { if (target) Mark(name, target.bounds, cam, shape); }
        public static void Mark(string name, Bounds bounds, Camera cam = null, string shape = "ellipse")
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            if (!cam) cam = Camera.main;
            if (!cam) { Unmark(name); return; }
            var min=new Vector2(float.MaxValue,float.MaxValue); var max=new Vector2(float.MinValue,float.MinValue);
            for(var i=0;i<8;i++) { var p=new Vector3((i&1)==0?bounds.min.x:bounds.max.x,(i&2)==0?bounds.min.y:bounds.max.y,(i&4)==0?bounds.min.z:bounds.max.z); var q=cam.WorldToScreenPoint(p); if(q.z<=0){Unmark(name);return;} min=Vector2.Min(min,q); max=Vector2.Max(max,q); }
            min=Vector2.Max(Vector2.zero,min); max=Vector2.Min(new Vector2(Screen.width,Screen.height),max);
            if(max.x>min.x&&max.y>min.y) SC_Mark(name,min.x,min.y,max.x-min.x,max.y-min.y,shape);
            else Unmark(name);
#endif
        }
        public static void Mark(string name, RectTransform target, Camera cam = null, string shape = "ellipse")
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            if (!target) return;
            var corners = new Vector3[4]; target.GetWorldCorners(corners);
            var min = RectTransformUtility.WorldToScreenPoint(cam, corners[0]);
            var max = min;
            for (int i = 1; i < corners.Length; i++)
            {
                var point = RectTransformUtility.WorldToScreenPoint(cam, corners[i]);
                min = Vector2.Min(min, point);
                max = Vector2.Max(max, point);
            }
            SC_Mark(name, min.x, min.y, max.x - min.x, max.y - min.y, shape);
#endif
        }
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        static void RuntimeInit() { var go=new GameObject("StreamCodeBridge"); Object.DontDestroyOnLoad(go); go.AddComponent<StreamCodeBridge>();
            // The chat usually has the keyboard. Without this Unity pauses the game whenever it does.
            Application.runInBackground=true;
            if (!hooked) { hooked=true; Application.logMessageReceived += (m,s,t)=>SC_Log(m,s,(int)t); } }
        internal static void Init() => SC_Init("StreamCodeBridge");
        public static void SetDemo(string value) { IsDemo=true; DemoRequested?.Invoke(); }
        public static void StopDemo(string value) { if(!IsDemo)return; IsDemo=false; DemoStopped?.Invoke(); }
        public static void SetViewport(string value) { var p=value.Split('|'); if(p.Length==2){Visible=p[0]=="1";if(float.TryParse(p[1],System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out var ratio))PixelRatio=ratio;} }
    }
}

using System.Collections;
using UnityEngine;
using UnityEngine.Rendering;

namespace StreamCode
{
    public sealed class StreamCodeBridge : MonoBehaviour
    {
        // Connect once the splash screen is gone and every Start in the first scene
        // has run, so ?demo=1 reaches its subscribers and captures show the game.
        IEnumerator Start()
        {
            while (!SplashScreen.isFinished && Time.realtimeSinceStartup < 15f) yield return null;
            yield return null;
            StreamCode.Init();
        }
        [UnityEngine.Scripting.Preserve]
        public void Demo(string v) => StreamCode.SetDemo(v);
        [UnityEngine.Scripting.Preserve]
        public void Input(string v) => StreamCode.StopDemo(v);
        [UnityEngine.Scripting.Preserve]
        public void Viewport(string v) => StreamCode.SetViewport(v);
#if ENABLE_LEGACY_INPUT_MANAGER
        void Update() { if(StreamCode.IsDemo&&(UnityEngine.Input.anyKeyDown||UnityEngine.Input.GetMouseButtonDown(0)||UnityEngine.Input.touchCount>0)) StreamCode.StopDemo("user"); }
#endif
    }
}

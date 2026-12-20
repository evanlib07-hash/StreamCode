using UnityEngine;

namespace StreamCode
{
    public sealed class StreamCodeBridge : MonoBehaviour
    {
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

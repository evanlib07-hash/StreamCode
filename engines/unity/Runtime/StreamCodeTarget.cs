using UnityEngine;

namespace StreamCode
{
    public sealed class StreamCodeTarget : MonoBehaviour
    {
        public string objectName;
        public string shape="ellipse";
        private string activeName;

        void LateUpdate()
        {
            var name = string.IsNullOrEmpty(objectName) ? gameObject.name : objectName;
            if (activeName != name)
            {
                OnDisable();
                activeName = name;
            }
            if (TryGetComponent<Renderer>(out var renderer) && renderer.enabled)
                StreamCode.Mark(name, renderer, null, shape);
            else if (TryGetComponent<Collider>(out var collider) && collider.enabled)
                StreamCode.Mark(name, collider, null, shape);
            else if (TryGetComponent<RectTransform>(out var rect))
            {
                var canvas = GetComponentInParent<Canvas>();
                var camera = canvas && canvas.renderMode != RenderMode.ScreenSpaceOverlay ? canvas.worldCamera : null;
                StreamCode.Mark(name, rect, camera, shape);
            }
            else StreamCode.Unmark(name);
        }

        void OnDisable()
        {
            if (activeName != null) StreamCode.Unmark(activeName);
            activeName = null;
        }
    }
}

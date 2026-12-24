using UnityEngine;

namespace StreamCode
{
    public sealed class StreamCodeTarget : MonoBehaviour
    {
        public string objectName;
        public string shape="ellipse";
        private string activeName;
        private readonly System.Collections.Generic.List<Renderer> renderers = new System.Collections.Generic.List<Renderer>();

        void LateUpdate()
        {
            var name = string.IsNullOrEmpty(objectName) ? gameObject.name : objectName;
            if (activeName != name)
            {
                OnDisable();
                activeName = name;
            }
            if (TryGetBounds(out var bounds))
                StreamCode.Mark(name, bounds, null, shape);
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

        // Models usually keep their meshes on child objects.
        bool TryGetBounds(out Bounds bounds)
        {
            bounds = default;
            var found = false;
            GetComponentsInChildren(renderers);
            foreach (var item in renderers)
            {
                if (!item.enabled) continue;
                // Skip child trails and particles, which would stretch the box.
                if (item.transform != transform && !(item is MeshRenderer || item is SkinnedMeshRenderer || item is SpriteRenderer)) continue;
                if (found) bounds.Encapsulate(item.bounds);
                else bounds = item.bounds;
                found = true;
            }
            return found;
        }

        void OnDisable()
        {
            if (activeName != null) StreamCode.Unmark(activeName);
            activeName = null;
        }
    }
}

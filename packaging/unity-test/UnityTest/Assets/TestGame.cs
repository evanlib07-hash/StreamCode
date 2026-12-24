#if !ENABLE_LEGACY_INPUT_MANAGER
#error Open Edit > Project Settings > Player > Other Settings, set Active Input Handling to Input Manager (Old), then let Unity restart.
#endif
using UnityEngine;

// Moves "player" with the keyboard or mouse. "orb" always circles by itself.
public sealed class TestGame : MonoBehaviour
{
    public Transform player;
    public Transform orb;
    int demoStarts, demoStops, errors;
    bool demo;
    float demoTime;

    void OnEnable()
    {
        StreamCode.StreamCode.DemoRequested += StartDemo;
        StreamCode.StreamCode.DemoStopped += StopDemo;
    }

    void OnDisable()
    {
        StreamCode.StreamCode.DemoRequested -= StartDemo;
        StreamCode.StreamCode.DemoStopped -= StopDemo;
    }

    void StartDemo() { demo = true; demoTime = 0f; demoStarts++; }
    void StopDemo() { demo = false; demoStops++; }

    void Update()
    {
        var angle = Time.time * 1.2f;
        orb.position = new Vector3(Mathf.Cos(angle) * 5f, 2.2f + Mathf.Sin(angle) * 1.2f, 0f);

        if (demo)
        {
            demoTime += Time.deltaTime;
            player.position = new Vector3(Mathf.Sin(demoTime * 2f) * 4f, -1.2f, 0f);
        }
        else
        {
            var x = 0f;
            var y = 0f;
            if (Input.GetKey(KeyCode.LeftArrow) || Input.GetKey(KeyCode.A)) x -= 1f;
            if (Input.GetKey(KeyCode.RightArrow) || Input.GetKey(KeyCode.D)) x += 1f;
            if (Input.GetKey(KeyCode.DownArrow) || Input.GetKey(KeyCode.S)) y -= 1f;
            if (Input.GetKey(KeyCode.UpArrow) || Input.GetKey(KeyCode.W)) y += 1f;
            var next = player.position + new Vector3(x, y, 0f) * (5f * Time.deltaTime);
            if (Input.GetMouseButtonDown(0))
            {
                var point = Input.mousePosition;
                point.z = -Camera.main.transform.position.z;
                next = Camera.main.ScreenToWorldPoint(point);
            }
            player.position = new Vector3(Mathf.Clamp(next.x, -6f, 6f), Mathf.Clamp(next.y, -3f, 3f), 0f);
        }

        if (Input.GetKeyDown(KeyCode.E))
        {
            errors++;
            // A real mistake, so this also proves the build reports null references.
            Transform missing = null;
            missing.position = Vector3.zero;
        }
    }

    void OnGUI()
    {
        var style = new GUIStyle(GUI.skin.label) { fontSize = Mathf.Max(14, Screen.height / 32) };
        GUILayout.BeginArea(new Rect(12, 12, Screen.width - 24, Screen.height / 3f));
        GUILayout.Label("Stream Code Unity test. Arrows or WASD move, click to jump, E makes an error.", style);
        GUILayout.Label("Demo: " + (demo ? "ON" : "off") + "   started " + demoStarts + ", stopped " + demoStops + "   errors made " + errors, style);
        GUILayout.EndArea();
    }
}

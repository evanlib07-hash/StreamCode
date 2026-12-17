# Unreal Engine bridge

Copy `Plugins/StreamCode` into the project plugins directory, enable **Stream Code** and **Pixel Streaming**, regenerate project files, then build. The plugin exposes `UStreamCodeSubsystem` Blueprint-callable `Mark`/`MarkComponent`; the intended workflow is to name gameplay actors and register them for streamed viewport marks.

Launch a Pixel Streaming build with `-PixelStreamingURL=ws://127.0.0.1:8888 -RenderOffScreen -ResX=1280 -ResY=720`. Start the signalling server using the Pixel Streaming Infrastructure scripts shipped with your Unreal installation, then serve `player/` through Stream Code's preview server. Copy it to `<project>/StreamCodePlayer` (or the location configured by the core preview server) and set `<project>/.streamcode/engine.json` to `{"engine":"unreal","player":"StreamCodePlayer","signalling":"ws://127.0.0.1:8888"}`.

The current worker 1 integration should serve the player folder and load its URL in the preview iframe. After compiling changes, use Unreal Live Coding (Ctrl+Alt+F11) for supported C++ edits; restart the editor for module/API or hot reload failures. UE 5.4+ Pixel Streaming API names vary, so validate the streamer selection and data-channel send call against the installed version.

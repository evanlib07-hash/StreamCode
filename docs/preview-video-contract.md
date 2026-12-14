# Main live build contract

This supersedes preview-contract.md for the visual-preview branch. Node 22+, plain modules. The preview server runs without the optional speech runtime. Only local HTTP on 127.0.0.1, on a separate port from Studio. Keep the iframe sandbox. Treat project content as untrusted.

## 3D previews

Load Three.js 0.180.0 through an import map, render a lit scene immediately, and keep a demo camera or bot running until the user takes over. Provide `window.larpDemo()` returning a cleanup function. The recorder sets `?demo=1`, waits for a painted frame and reads the composited surface. Use `preserveDrawingBuffer: true` for reliable readback. Check each clip for a visible scene.

Call `window.larp?.mark('car', {x,y,w,h}, canvas)` each frame with the projected bounds in canvas backing pixels. The canvas argument defaults to the first canvas. Use `null` for the rectangle when the object leaves the screen. Ask for `preview_focus` with `selector: "3d:car"`. Names use 1–64 letters, digits, underscores, dots or hyphens, cannot start with a dot, and are limited to 256 active marks. A mark covering the whole canvas is ignored. Ordinary 2D rectangles still use page CSS pixels.

Listen for `larp:viewport`. Use the bridge's `pixelRatio`, skip rendering while `visible` is false, and divide mouse movement by the current `scale` on fitted previews. Request pointer lock only from a user gesture. Escape releases it. See [the fixture](../scripts/fixtures/three/index.html).

## MCP and storage

All calls use the larp_preview server and structuredContent. Failed calls use isError. Clean notes of control characters and surrounding whitespace, redact secrets, limit to 80 characters. A target is either `{selector:string}` or `{rect:{x,y,w,h}}` in page CSS pixels with finite positive size.

| Tool | Input | Result |
| --- | --- | --- |
| preview_start | {dir:absolute directory, port?:integer} | {url,dir,stopKey} for that exact directory |
| preview_focus | {note:string, ...target} | {note,...target} |
| preview_ship | {note:string, focus?:target} | {url,note,file,clip,errors,focus?} + PNG image content |
| preview_screenshot | {url?,width?,height?,waitMs?,note?} | {url,file,width,height,note} + PNG image content, no version |
| preview_errors | {url?} | {url,errors,console?} |
| preview_reload | {} | {url,reloadedAt} |

Use the last started URL by default. adapters/preview.mjs exports previewShip(url, options) resolving to {url,file,clip,errors,data} where data is base64 PNG. After settling, capture the demo and 3–5 seconds of video using headless Chromium. Store absolute PNG and WebM paths with the same stem (milliseconds, hyphen, six lowercase hex digits) in the existing previews folder. Prune clips with screenshots. Serve only validated basenames from /preview-shots/. Never include image bytes in events.

The server generates a random private stopKey per server. POST /__larp/stop with x-larp-stop matching it closes clients, watcher and server. No CORS. Close everything on MCP stdin EOF. Studio keeps ownership keys in memory only via onPreview, releasing each server after its last chat is deleted or on quit. Do not expose keys or absolute directories to Main, OBS or saved chat state.

## Studio events

Every event has {kind,id,t}, where id is the agent id and t is seconds since session creation. Process each completed successful tool call once. Only ship creates a version. Preview-specific events and metadata stay off the broadcast feed.

| kind | Additional fields |
| --- | --- |
| preview | {url,folder} on start, folder is the last directory name with a trailing slash. session.preview is {url,folder}. |
| focus | {note,...target} |
| ship | {note,file,clip,errors,url?,focus?}, media basenames only |
| shot | {file,note} for agent thumbnails |
| errors | {errors,url?} for preview_errors, errors are limited arrays of {message,source?,line?} |
| file | Existing {path,fileId,added,removed} plus previewPath (slash-separated relative path inside active preview or null outside). Resolve relative edits from project cwd. |
| reload | Explicit preview_reload only. File events already imply fallback reload. |
| tool | Existing {tool,task} is the activity source. Use the most recent safe task to show a line after 10 seconds of silence during work. |

Each new preview starts covered by “Starting preview…” until a matching ship or in-folder edit after that start. Resolve history on open. A manual source takes precedence. Starts for the same directory during one turn retain the first server as the active URL. Studio registers each listener for cleanup and uses that active URL for the workers’ ships and error reports. A different folder or a new turn starts a new preview.

## Live transport

HTML loads /__larp/live.js. GET /__larp/events is an EventSource with default message events, each `data: {"type":"css","path":"styles/main.css"}` or `data: {"type":"reload","path":"main.js"}` followed by two newlines. Debounce file changes about 150 ms. Swap stylesheet links, reload other changes in demo mode. Preserve explicit user control until demo resumes where possible.

All window messages are objects {larp:type,...fields}. Main sends only to the current iframe origin, accepts only that origin AND that frame's contentWindow. The child binds to the local parent via hello, checks source and origin, and replies to that origin only. Send hello on every frame load. No secrets, commands, code or paths from the host.

| Direction | type | Fields |
| --- | --- | --- |
| parent → child | hello | {demo:boolean} |
| parent → child | demo | {demo:boolean} |
| parent → child | focus | {id,...target} or {id,clear:true} |
| child → parent | ready | {connected:boolean,files:string[],demo:boolean} on hello, SSE connection and loaded script/style changes, paths relative to root |
| child → parent | mode | {demo:boolean} on takeover or resume |
| child → parent | rect | {id,rect:{x,y,w,h},width,height} resolved viewport box + viewport size, refresh on resize and scroll |
| child → parent | errors | {errors:[{message,source?,line?}]} cumulative for this document, including failed loads |

Agent iframe and capture use ?demo=1. A window.larpDemo() hook can return a cleanup function. Dispatch larp:demo with detail {demo:boolean} on mode changes. User pointer input immediately stops the demo and focuses the game. A query-only demo can set window.larpDemo=true to suppress fallback input and switch URLs on takeover. Use smooth synthetic canvas inputs or gentle DOM scrolling and hover if no custom demo.

## Presence and UI integration

public/studio/presence.js exports presence(layout) returning:

- update(events, agents, snippets, sessionId, enabled) after crew and timeline render, processing fresh events only
- message(data) for validated rect replies and ready (re-send active targets)
- spawn(id), move(id,target), place(id,event), celebrate(id), return(id) for each avatar's lifecycle
- reset() to clear transient state on source changes

Presence owns a single pointer-transparent overlay, queries the current .sc-media iframe, sends focus messages directly with the exact origin, and tracks scroll and resize. Use data-agent on cards, .sc-version chips, .sc-edit lines and overlays for hover linking. Use .sc-avatar, .sc-focus, .crew-away for testing. Cap at eight plus overflow count. Remove outlines on ship or after 12 s and return avatars after 20 s idle or finish. Preserve the same bot artwork and show snippets as plain text.

Main owns the bridge, passes messages and calls update. Timeline owns .sc-version, .sc-edit, .sc-snapshot, .sc-wipe, .sc-caption, .sc-pulse, .sc-activity and .sc-play-build. Use .sc-errors and .sc-watch-demo for badge buttons. Honor reduced motion, retaining static captions and focus outlines. Keep controls keyboard accessible.

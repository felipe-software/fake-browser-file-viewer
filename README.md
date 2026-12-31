# fake-browser-file-viewer

![The browser's image viewer and this repo's copy, side by side](demo.gif)

When you open a `.png` link, the browser builds a small HTML page around the image. This server sends its own version of that page, made to look and behave the same.

Since it's a normal page, you can add things a raw file can't have, like a custom title or icon.

## How it works

- If you open the link in a tab, the browser sends `Sec-Fetch-Dest: document` and the server replies with HTML.
- Anything else, like an `<img>` tag or curl, is redirected to the real file.
- Firefox lets pages load its own viewer stylesheet, so the page links to it. Chrome's styles are hardcoded, so those are copied.
- About 100 lines of JavaScript copy the zoom, both on click and with Ctrl and +.
- Ctrl+S downloads the file instead of the page.

## Try it

```sh
node server.js
```

Open http://localhost:4810. There's nothing to install. Put your own files in `files/` to test them.

## What doesn't match

- Videos with sound may not autoplay.
- "Save page as" in the browser menu saves the HTML.
- In Firefox, zoom can be off by about 1%, or by more if you reload while zoomed in.
- I haven't tested Safari or phones.

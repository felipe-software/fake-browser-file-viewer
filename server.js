const http = require("http")
const fs = require("fs")
const path = require("path")

const PORT = Number(process.env.PORT ?? 4810)
const FILES_PORT = Number(process.env.FILES_PORT ?? PORT + 1)
const appUrl = `http://localhost:${PORT}`
const filesUrl = `http://localhost:${FILES_PORT}`
const filesFolder = path.join(__dirname, "files")

const MIME_TYPES = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    avif: "image/avif",
    mp4: "video/mp4",
    webm: "video/webm",
}

const getFile = (name) => {
    const [, extension] = /^[\w-]+\.(\w+)$/.exec(name) ?? []
    const isSupported = Object.hasOwn(MIME_TYPES, extension ?? "")
    const filePath = path.join(filesFolder, name)
    if (!isSupported || !fs.existsSync(filePath)) return null
    return { name, filePath, type: MIME_TYPES[extension] }
}

const readView = (view) => fs.readFileSync(path.join(__dirname, "views", `${view}.html`), "utf8")

const fillView = (view, values) => readView(view).replace(/{{(\w+)}}/g, (_, key) => values[key])

const hasAlphaChannel = ({ filePath, type }) => {
    if (type !== "image/png") return false
    const colorType = fs.readFileSync(filePath)[25]
    return colorType === 4 || colorType === 6
}

const renderFile = (file) => {
    const [kind, format] = file.type.split("/")
    return fillView(kind, {
        name: file.name,
        fileUrl: `${filesUrl}/${file.name}`,
        type: format.toUpperCase(),
        imageClass: hasAlphaChannel(file) ? "transparent" : "",
    })
}

const renderIndex = () => {
    const names = fs.readdirSync(filesFolder).filter(getFile)
    const rows = names.map(
        (name) =>
            `<tr><td>${name}</td><td><a target="_blank" href="${appUrl}/${name}">HTML copy</a></td><td><a target="_blank" href="${filesUrl}/${name}">Real viewer</a></td></tr>`,
    )
    return fillView("index", { rows: rows.join("\n") })
}

const app = http.createServer((req, res) => {
    const name = new URL(req.url, appUrl).pathname.slice(1)
    const headers = { "Cache-Control": "private, no-store", Vary: "Sec-Fetch-Dest" }
    const htmlHeaders = { ...headers, "Content-Type": "text/html; charset=utf-8" }
    if (name === "") return res.writeHead(200, htmlHeaders).end(renderIndex())

    const file = getFile(name)
    if (!file) return res.writeHead(404).end("Not found")

    const isOpenedInTab = req.headers["sec-fetch-dest"] === "document"
    if (isOpenedInTab) return res.writeHead(200, htmlHeaders).end(renderFile(file))
    res.writeHead(302, { ...headers, Location: `${filesUrl}/${name}` }).end()
})

const files = http.createServer((req, res) => {
    const url = new URL(req.url, filesUrl)
    const file = getFile(url.pathname.slice(1))
    if (!file) return res.writeHead(404).end("Not found")

    const { size } = fs.statSync(file.filePath)
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "")
    const start = range ? Number(range[1]) : 0
    const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    if (start > end) return res.writeHead(416, { "Content-Range": `bytes */${size}` }).end()

    const headers = { "Content-Type": file.type, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 }
    if (range) headers["Content-Range"] = `bytes ${start}-${end}/${size}`
    if (url.searchParams.has("download")) headers["Content-Disposition"] = `attachment; filename="${file.name}"`
    res.writeHead(range ? 206 : 200, headers)
    fs.createReadStream(file.filePath, { start, end }).on("error", () => res.destroy()).pipe(res)
})

files.listen(FILES_PORT, "localhost")
app.listen(PORT, "localhost", () => console.log(`Open ${appUrl}`))

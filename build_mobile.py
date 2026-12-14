"""把多文件版打包成单个 HTML，便于手机端本地打开。

用法：python build_mobile.py
输出：../咖啡豆供应链查询-手机单文件版.html
改完 data.js / app.js / styles.css 后重跑即可。
"""
import pathlib

HERE = pathlib.Path(__file__).parent
html = (HERE / "index.html").read_text(encoding="utf-8")
css = (HERE / "styles.css").read_text(encoding="utf-8")
data = (HERE / "data.js").read_text(encoding="utf-8")
app = (HERE / "app.js").read_text(encoding="utf-8")

# 防止内联脚本内容意外闭合 script 标签
def safe(js: str) -> str:
    return js.replace("</script", "<\\/script")

html = html.replace('<link rel="stylesheet" href="styles.css">',
                    "<style>\n" + css + "\n</style>")
html = html.replace('<script src="data.js"></script>',
                    "<script>\n" + safe(data) + "\n</script>")
html = html.replace('<script src="app.js"></script>',
                    "<script>\n" + safe(app) + "\n</script>")

out = HERE.parent / "咖啡豆供应链查询-手机单文件版.html"
out.write_text(html, encoding="utf-8")
print("生成:", out)
print("大小: %.1f KB" % (out.stat().st_size / 1024))
for f in ["styles.css", "data.js", "app.js"]:
    print("  %s 已内联: %s" % (f, ('src="%s"' % f) not in html and ('href="%s"' % f) not in html))

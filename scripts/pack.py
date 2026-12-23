"""只打包离线 HTML 和构建脚本选出的许可文件，并回读检查内容和 UTF-8 文件名。"""
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def pack(html, archive, licenses):
    fonts = Path(__file__).resolve().parents[1] / "assets" / "fonts"
    files = {html.name: html}
    for name in licenses:
        files["字体许可/" + name] = fonts / name

    # 使用 ZipInfo 的固定时间，避免文件修改时间影响构建结果。
    with ZipFile(archive, "w") as zf:
        for name, source in files.items():
            zf.writestr(ZipInfo(name), source.read_bytes(), compress_type=ZIP_DEFLATED)

    with ZipFile(archive) as zf:
        if zf.namelist() != list(files):
            raise RuntimeError("试玩包文件清单不一致")
        for name, source in files.items():
            if not zf.getinfo(name).flag_bits & 0x800 or zf.read(name) != source.read_bytes():
                raise RuntimeError("文件名编码或压缩包内容异常：" + name)


if __name__ == "__main__":
    pack(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3:])

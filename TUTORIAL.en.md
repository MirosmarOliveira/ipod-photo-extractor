# Tutorial: Extracting Photos from an iPod Nano

[Português](TUTORIAL.md) | [English](TUTORIAL.en.md)

This tutorial explains how to prepare your files, configure the source folder, and run [`extrair.py`](extrair.py) on Windows.

## 1. Prepare the files

1. Copy the `.ithmb` files from the iPod or backup to a folder on your computer.
2. Do not modify the contents of the files. The script reads their binary data directly.
3. Keep an original copy in another location before you begin.

The program also searches inside subfolders. A file name must contain `1092` or `1093`; these codes determine the dimensions assumed by the script.

## 2. Configure the source folder

By default, the script searches for `.ithmb` files in the same folder as `extrair.py`. To use another folder, open the file in a text editor or VS Code and find:

```python
PASTA_ORIGEM = os.path.dirname(os.path.abspath(__file__))
```

Replace the line with the directory where you placed the `.ithmb` files. For example:

```python
PASTA_ORIGEM = r"D:\iPod Backup"
```

Keep the `r` before the quotation mark and use a folder path, not the path to an individual file. By default, the output folder named `Fotos_Extraidas_HD` is created inside this source folder.

To change the output folder, also update the `PASTA_SAIDA` line. For example:

```python
PASTA_SAIDA = r"D:\Recovered Photos"
```

## 3. Check Python and install Pillow

Open PowerShell and check that Python is available:

```powershell
python --version
```

Install the Pillow library:

```powershell
python -m pip install Pillow
```

You can also install all dependencies listed by the project with `python -m pip install -r requirements.txt`.

If the `python` command is not recognized, install Python for Windows and enable **Add Python to PATH** during installation. Then open a new PowerShell window.

## 4. Run the extractor

In PowerShell, navigate to the folder containing `extrair.py`. For example:

```powershell
cd "C:\path\to\ipod-photo-extractor"
```

Run:

```powershell
python .\extrair.py
```

The program displays the `.ithmb` files it found and the number of complete images it expects to read from each file. When finished, it should display `Processo finalizado!`.

## 5. Check the images

Open `Fotos_Extraidas_HD` inside the directory set in `PASTA_ORIGEM`. Each source file gets its own subfolder, for example:

```text
Fotos_Extraidas_HD
├── F1092_1
│   ├── foto_0001.png
│   └── ...
└── F1093_1
    ├── foto_0001.png
    └── ...
```

`1092` images are 80 × 80 pixel thumbnails. `1093` images are read as 512 × 512 pixels and, with the default settings, may have black borders removed, be upscaled by 2x, and be sharpened. If border removal crops the image first, the resulting dimensions may be smaller than 1024 × 1024.

## 6. Adjust image processing (optional)

At the top of `extrair.py`, change the options as needed:

```python
FATOR_ESCALA = 2
REMOVER_BORDAS = True
APLICAR_NITIDEZ = True
```

- To keep possible black borders, set `REMOVER_BORDAS = False`.
- To upscale `1093` images by 3x, set `FATOR_ESCALA = 3`.
- To disable the unsharp mask after upscaling, set `APLICAR_NITIDEZ = False`.
- To keep `1093` images at their original size, set `FATOR_ESCALA = 1`.

The scale and sharpening options do not upscale `1092` thumbnails. Run the script again after changing a setting. Existing output files with the same names are overwritten, so move or rename the previous output folder if you want to keep it.

## 7. Use `executar.bat` (optional)

You can also double-click `executar.bat`. It uses the Python installation available on `PATH` and attempts to install Pillow if it is missing. If the `python` command is unavailable, follow the Python installation instructions above or use PowerShell with the full path to Python.

## Common issues

| Message or symptom | What to check |
| --- | --- |
| `python` is not recognized | Python installation and the option to add it to `PATH`; reopen PowerShell. |
| `No module named PIL` | Install Pillow with `python -m pip install Pillow` using the same Python that runs the script. |
| No files found | The `PASTA_ORIGEM` path, file locations, and `.ithmb` extension. |
| `[PULADO] Formato desconhecido` | The file name does not contain `1092` or `1093`; confirm the code and format before changing anything. |
| Corrupted images, unusual colors, or unexpected dimensions | The script assumes little-endian RGB565 and fixed dimensions for each code. Files in another format do not match these assumptions. |
| Photos have borders or content is cropped | Compare the results and, if needed, disable `REMOVER_BORDAS`. |

## Important notes

- Processing uses consecutive blocks; trailing bytes that cannot complete the last image are ignored.
- Input files are not removed or modified.
- Existing PNGs may be overwritten when the program runs again.
- Upscaling creates interpolated pixels; it does not turn a thumbnail into an original high-resolution photo.

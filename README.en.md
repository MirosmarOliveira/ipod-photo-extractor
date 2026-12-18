# iPod Nano 6th Generation Photo Extractor

[Português](README.md) | [English](README.en.md)

This project contains a Python script that locates `.ithmb` files and extracts the images stored in them. Images are converted to PNG and saved in separate folders for each source file. For files identified as `1093`, the script can also remove black borders, upscale images by 2x, and apply sharpening.

> **Important:** upscaling interpolates pixels. It creates larger image files, but it does not recover details that were not present in the original image.

## Contents

- [`extrair.py`](extrair.py): locates, interprets, and exports images.
- [`TUTORIAL.md`](TUTORIAL.md): detailed setup and usage instructions in Portuguese.
- [`README.md`](README.md): this README in Portuguese.
- [`TUTORIAL.en.md`](TUTORIAL.en.md): detailed setup and usage instructions in English.
- `Fotos_Extraidas_HD/`: output folder created by the script (not included in the repository).
- `executar.bat`: Windows shortcut for running the script.
- `requirements.txt`: Python project dependencies.

## Requirements

- Windows (or a compatible Python environment).
- Python installed and available through the `python` command.
- Pillow, the image library used by the program.

Install Pillow if it is not already installed:

```powershell
python -m pip install Pillow
```

The script also uses `os` and `struct`, which are part of Python's standard library and do not need to be installed separately.

## Quick start

1. Copy the `.ithmb` files into the project folder (or change `PASTA_ORIGEM` in [`extrair.py`](extrair.py)).
2. Install dependencies using the command above or `python -m pip install -r requirements.txt`.
3. Open PowerShell in that folder and run:

   ```powershell
   python .\extrair.py
   ```

4. Open the `Fotos_Extraidas_HD` folder to view the exported images.

See [`TUTORIAL.en.md`](TUTORIAL.en.md) for the full step-by-step guide, including how to change the input folder.

## How the script identifies and reads files

The program recursively searches for files with the `.ithmb` extension (extension matching is case-insensitive). The file name must also contain one of the following codes:

| Code in file name | Assumed dimensions | Processing |
| --- | ---: | --- |
| `1093` | 512 × 512 pixels | Identified as a primary image; receives the configured upscale. |
| `1092` | 80 × 80 pixels | Identified as a thumbnail; is not upscaled. |
| Any other code, or no code | — | Skipped and reported as an unknown format. |

Each input pixel is interpreted as little-endian RGB565 (two bytes per pixel). The script divides the file into consecutive blocks of the expected size for the selected resolution. Each complete block is converted to RGB and saved as a PNG named `foto_0001.png`, `foto_0002.png`, and so on.

Trailing data that is not enough to make a complete image block is ignored. The program does not validate metadata, orientation, duplicates, or the file contents beyond the expected block size.

## Output folders and files

For each `.ithmb` file found, the program creates a subfolder inside `Fotos_Extraidas_HD`, using the source file name without the `.ithmb` extension. For example:

```text
Fotos_Extraidas_HD/
├── F1092_1/
│   ├── foto_0001.png
│   └── ...
└── F1093_1/
    ├── foto_0001.png
    └── ...
```

Image numbering starts at `foto_0001.png` for each input file. If files in different source folders have the same base name, they share the same output folder and may overwrite images with matching names.

## Configuration

Options are defined near the top of [`extrair.py`](extrair.py):

```python
PASTA_ORIGEM = os.path.dirname(os.path.abspath(__file__))
PASTA_SAIDA = os.path.join(PASTA_ORIGEM, "Fotos_Extraidas_HD")

FATOR_ESCALA = 2
REMOVER_BORDAS = True
APLICAR_NITIDEZ = True
```

- **`PASTA_ORIGEM`**: directory recursively searched for `.ithmb` files. Change it to the location of your files. The `r` prefix makes the backslashes in a Windows path a raw string.
- **`PASTA_SAIDA`**: directory where PNGs are saved. By default, it is inside the source folder.
- **`FATOR_ESCALA`**: upscale factor applied only to `1093` images when greater than `1`. With a value of `2`, a 512 × 512 image becomes at most 1024 × 1024 pixels; border cropping may reduce the dimensions before upscaling.
- **`REMOVER_BORDAS`**: attempts to remove outer black areas. To avoid aggressive cropping, the crop is only applied if the detected box retains more than 40% of both the original width and height. Dark content near the edges may still be affected, so check important images.
- **`APLICAR_NITIDEZ`**: applies an unsharp mask after upscaling `1093` images. It does not add real photographic detail.

`1092` thumbnails are not upscaled even when `FATOR_ESCALA` is greater than `1`, but they are still subject to the border-removal option.

## Running with `executar.bat`

The `executar.bat` file is a Windows shortcut that uses the Python installation available on `PATH`. If Pillow is missing, it attempts to install it before running the script. You can also run the PowerShell commands in the quick start.

## Troubleshooting

### `python` is not recognized

Install Python and enable the option to add it to `PATH`, or use the full path to the executable. Close and reopen PowerShell after changing `PATH`.

### `No module named PIL`

Install Pillow in the same Python environment used to run the script:

```powershell
python -m pip install Pillow
```

### No `.ithmb` files were found

Check that `PASTA_ORIGEM` points to an existing directory and that the files are in it or in one of its subfolders. The search looks for the `.ithmb` extension, and the file name must also contain `1092` or `1093` to be processed.

### A file is reported as an unknown format

The script only recognizes the `1092` and `1093` codes in the file name. Do not rename a file unless you have confirmed its actual format and resolution: the block sizes depend on these codes.

### Images have incorrect colors or dimensions

The program assumes little-endian RGB565 data and fixed dimensions (512 × 512 or 80 × 80). Files with a different layout, header, resolution, or encoding will not be interpreted correctly by this version.

### Photos look dark, cropped, or lack detail

First compare the `1092` PNGs, which are not upscaled, with the `1093` images. To prevent automatic cropping, set `REMOVER_BORDAS = False`. Upscaling and sharpening are visual treatments, not restoration of lost information.

## Data safety

The program does not delete `.ithmb` input files, but it can overwrite existing PNGs with the same path and name. Keep a copy of the input files, and rename or move the output folder before running again if you want to preserve an earlier export.

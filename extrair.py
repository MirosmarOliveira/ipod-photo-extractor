"""
====================================================================
Extrator e Aprimorador de Fotos - iPod Nano 6ª Geração (.ithmb)
Versão: 2.1 (Busca Automática + Upscale HD 1024px)
Desenvolvido por: Mirosmar Oliveira
GitHub: https://github.com
====================================================================
"""

import os
import struct
from PIL import Image, ImageFilter, ImageChops

# Configurações de Diretórios
PASTA_ORIGEM = os.path.dirname(os.path.abspath(__file__))
PASTA_SAIDA = os.path.join(PASTA_ORIGEM, "Fotos_Extraidas_HD")

# Configurações de Aprimoramento
FATOR_ESCALA = 2          # 2x aumenta 512px para 1024px
REMOVER_BORDAS = True     # Remove barras pretas de preenchimento com segurança
APLICAR_NITIDEZ = True    # Melhora a definição após aumentar a escala

def encontrar_arquivos_ithmb(pasta_base):
    """Procura arquivos .ithmb na pasta raiz e subpastas (ex: Thumbs)."""
    encontrados = []
    for raiz, _, arquivos in os.walk(pasta_base):
        for arq in arquivos:
            if arq.lower().endswith(".ithmb"):
                encontrados.append(os.path.join(raiz, arq))
    return encontrados

def cortar_bordas_pretas_seguro(img):
    """Remove bordas pretas externas sem cortar fotos noturnas/escuras."""
    fundo = Image.new(img.mode, img.size, (0, 0, 0))
    diff = ImageChops.difference(img, fundo)
    diff = ImageChops.add(diff, diff, 2.0, -25)
    caixa = diff.getbbox()

    if caixa:
        largura_corte = caixa[2] - caixa[0]
        altura_corte = caixa[3] - caixa[1]
        # Só aplica o corte se sobrar pelo menos 40% da imagem original
        if largura_corte > img.width * 0.4 and altura_corte > img.height * 0.4:
            return img.crop(caixa)
    return img

def aprimorar_imagem(img, aplicar_upscale=True):
    """Corta bordas pretas, aumenta a resolução com Lanczos e aplica nitidez."""
    if REMOVER_BORDAS:
        img = cortar_bordas_pretas_seguro(img)

    if aplicar_upscale and FATOR_ESCALA > 1:
        nova_largura = img.width * FATOR_ESCALA
        nova_altura = img.height * FATOR_ESCALA
        img = img.resize((nova_largura, nova_altura), Image.Resampling.LANCZOS)

        if APLICAR_NITIDEZ:
            img = img.filter(ImageFilter.UnsharpMask(radius=1.5, percent=120, threshold=3))

    return img

def extrair_ithmb(caminho_completo):
    nome_arquivo = os.path.basename(caminho_completo)
    nome_upper = nome_arquivo.upper()

    # Identifica a resolução nativa pelo código do arquivo
    if "1093" in nome_upper:
        largura, altura = 512, 512
        eh_principal = True
    elif "1092" in nome_upper:
        largura, altura = 80, 80
        eh_principal = False
    else:
        print(f"[PULADO] Formato desconhecido: {nome_arquivo}")
        return

    subpasta = os.path.join(PASTA_SAIDA, nome_arquivo.replace(".ithmb", ""))
    os.makedirs(subpasta, exist_ok=True)

    total_pixels = largura * altura
    bytes_por_imagem = total_pixels * 2  # RGB565 (2 bytes por pixel)
    tamanho_arquivo = os.path.getsize(caminho_completo)
    total_imagens = tamanho_arquivo // bytes_por_imagem

    print(f"Processando: {nome_arquivo} -> {total_imagens} fotos ({largura}x{altura}px)")

    with open(caminho_completo, "rb") as f:
        for i in range(total_imagens):
            dados = f.read(bytes_por_imagem)
            if len(dados) < bytes_por_imagem:
                break

            pixels = struct.unpack(f"<{total_pixels}H", dados)
            rgb_bytes = bytearray(total_pixels * 3)

            for idx, p in enumerate(pixels):
                pos = idx * 3
                rgb_bytes[pos]     = ((p >> 11) & 0x1F) * 255 // 31  # R
                rgb_bytes[pos + 1] = ((p >> 5)  & 0x3F) * 255 // 63  # G
                rgb_bytes[pos + 2] = (p & 0x1F) * 255 // 31          # B

            img = Image.frombytes("RGB", (largura, altura), bytes(rgb_bytes))
            img_final = aprimorar_imagem(img, aplicar_upscale=eh_principal)

            caminho_foto = os.path.join(subpasta, f"foto_{i+1:04d}.png")
            img_final.save(caminho_foto, optimize=True)

    print(f"[OK] Salvas em: {subpasta}\n")

if __name__ == "__main__":
    print("====================================================================")
    print(" Extrator de Fotos iPod Nano 6G - v2.1 (Upscale HD)")
    print(" Desenvolvido por: Mirosmar Oliveira")
    print(" GitHub: https://github.com")
    print("====================================================================\n")

    arquivos = encontrar_arquivos_ithmb(PASTA_ORIGEM)

    if not arquivos:
        print(f"[ERRO] Nenhum arquivo .ithmb encontrado dentro de: {PASTA_ORIGEM}")
    else:
        print(f"Arquivos encontrados ({len(arquivos)}):")
        for a in arquivos:
            print(f" - {a}")
        print()

        for caminho in arquivos:
            extrair_ithmb(caminho)

    print("Processo finalizado!")

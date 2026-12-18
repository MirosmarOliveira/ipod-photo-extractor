# Extrator de fotos do iPod Nano 6ª geração

[Português](README.md) | [English](README.en.md)

Este projeto contém um script Python para localizar arquivos `.ithmb` e extrair as imagens armazenadas neles. As imagens são convertidas para PNG e salvas em pastas separadas por arquivo de origem. Para arquivos identificados como `1093`, o script também pode remover bordas pretas, ampliar a imagem em 2x e aplicar nitidez.

> **Importante:** o aumento de resolução é uma interpolação de pixels. Ele produz arquivos maiores, mas não recupera detalhes que não existiam na imagem original.

## Conteúdo

- [`extrair.py`](extrair.py): localiza, interpreta e exporta as imagens.
- [`TUTORIAL.md`](TUTORIAL.md): instruções detalhadas para preparar e executar o programa no Windows.
- [`README.en.md`](README.en.md): this README in English.
- [`TUTORIAL.en.md`](TUTORIAL.en.md): the detailed tutorial in English.
- `Fotos_Extraidas_HD/`: pasta de saída criada pelo script (não incluída no repositório).
- `executar.bat`: atalho para executar o script no Windows.
- `requirements.txt`: dependências Python do projeto.

## Requisitos

- Windows (ou um ambiente Python compatível).
- Python instalado e disponível pelo comando `python`.
- Pillow, a biblioteca de imagens usada pelo programa.

Instale o Pillow, se necessário:

```powershell
python -m pip install Pillow
```

O script também usa `os` e `struct`, que fazem parte da biblioteca padrão do Python e não precisam ser instalados separadamente.

## Início rápido

1. Copie os arquivos `.ithmb` para a pasta do projeto (ou altere `PASTA_ORIGEM` em [`extrair.py`](extrair.py)).
2. Instale as dependências usando o comando acima ou `python -m pip install -r requirements.txt`.
3. Abra o PowerShell nessa pasta e execute:

   ```powershell
   python .\extrair.py
   ```

4. Abra a pasta `Fotos_Extraidas_HD` para conferir as imagens exportadas.

Veja [`TUTORIAL.md`](TUTORIAL.md) para o passo a passo completo, incluindo como alterar a pasta de entrada.

## Como o script identifica e interpreta os arquivos

O programa procura recursivamente arquivos cuja extensão seja `.ithmb` (a busca da extensão não diferencia maiúsculas de minúsculas). O nome do arquivo também precisa conter um dos códigos abaixo:

| Código no nome | Tamanho assumido | Tratamento |
| --- | ---: | --- |
| `1093` | 512 × 512 pixels | Identificado como imagem principal; recebe o upscale configurado. |
| `1092` | 80 × 80 pixels | Identificado como miniatura; não recebe upscale. |
| Outro código ou nenhum dos dois | — | Ignorado e indicado como formato desconhecido. |

Cada pixel de entrada é interpretado como RGB565 little-endian (dois bytes por pixel). O script divide o arquivo em blocos consecutivos do tamanho esperado para a resolução correspondente. Para cada bloco completo, converte os valores de cor para RGB e grava um PNG chamado `foto_0001.png`, `foto_0002.png` e assim por diante.

Dados no fim do arquivo que não completem um bloco inteiro são ignorados. O programa não verifica metadados, orientação, duplicatas nem a validade do conteúdo além do tamanho de cada bloco.

## Pastas e arquivos gerados

Para cada `.ithmb` encontrado, o programa cria uma subpasta dentro de `Fotos_Extraidas_HD`, usando o nome do arquivo sem a extensão `.ithmb`. Por exemplo:

```text
Fotos_Extraidas_HD/
├── F1092_1/
│   ├── foto_0001.png
│   └── ...
└── F1093_1/
    ├── foto_0001.png
    └── ...
```

Os nomes das imagens são reiniciados em `foto_0001.png` para cada arquivo de entrada. Se dois arquivos em pastas diferentes tiverem o mesmo nome-base, eles usarão a mesma pasta de saída e poderão sobrescrever imagens com o mesmo nome.

## Configurações

As opções ficam no início de [`extrair.py`](extrair.py):

```python
PASTA_ORIGEM = os.path.dirname(os.path.abspath(__file__))
PASTA_SAIDA = os.path.join(PASTA_ORIGEM, "Fotos_Extraidas_HD")

FATOR_ESCALA = 2
REMOVER_BORDAS = True
APLICAR_NITIDEZ = True
```

- **`PASTA_ORIGEM`**: diretório que será percorrido em busca dos `.ithmb`. Altere para o local dos seus arquivos. O prefixo `r` da string evita que as barras invertidas do Windows sejam interpretadas como caracteres especiais.
- **`PASTA_SAIDA`**: diretório onde os PNGs serão gravados. Por padrão, fica dentro da pasta de origem.
- **`FATOR_ESCALA`**: fator de ampliação aplicado somente às imagens `1093` quando maior que `1`. Com o valor `2`, uma imagem de 512 × 512 pixels passa a ter no máximo 1024 × 1024 pixels; o corte de bordas pode reduzir as dimensões antes da ampliação.
- **`REMOVER_BORDAS`**: tenta retirar áreas pretas externas. Para evitar cortes agressivos, a função só usa a caixa encontrada se ela conservar mais de 40% da largura e mais de 40% da altura. Ainda assim, confira imagens importantes, pois conteúdo escuro junto às bordas pode ser afetado.
- **`APLICAR_NITIDEZ`**: aplica uma máscara de nitidez após o upscale das imagens `1093`. Não aumenta os detalhes reais da fotografia.

As miniaturas `1092` não são ampliadas, mesmo que `FATOR_ESCALA` seja maior que `1`, mas continuam sujeitas à opção de remoção de bordas.

## Execução pelo arquivo `executar.bat`

O arquivo `executar.bat` é um atalho para Windows que usa o Python disponível no `PATH`. Se o Pillow não estiver instalado, ele tenta instalá-lo e, em seguida, executa o script. Também é possível executar os comandos do início rápido no PowerShell.

## Resolução de problemas

### `python` não é reconhecido

Instale o Python e habilite a opção para adicioná-lo ao `PATH`, ou use o caminho completo para o executável. Feche e reabra o PowerShell após alterar o `PATH`.

### `No module named PIL`

Instale o Pillow no mesmo ambiente Python usado para executar o script:

```powershell
python -m pip install Pillow
```

### Nenhum arquivo `.ithmb` foi encontrado

Confirme o valor de `PASTA_ORIGEM`, que ela existe e que os arquivos estão dentro dela ou em subpastas. A busca considera a extensão `.ithmb`, mas o nome também precisa conter `1092` ou `1093` para ser processado.

### O arquivo é indicado como formato desconhecido

O script só reconhece os códigos `1092` e `1093` no nome. Não renomeie um arquivo sem confirmar primeiro o formato e a resolução reais: os tamanhos de bloco são definidos por esses códigos.

### As imagens têm cores ou dimensões incorretas

O programa pressupõe dados RGB565 little-endian e dimensões fixas (512 × 512 ou 80 × 80). Arquivos com outro layout, cabeçalhos, resolução ou codificação não são interpretados corretamente por esta versão.

### As fotos aparecem escuras, cortadas ou sem detalhes

Verifique primeiro os PNGs `1092`, que não recebem upscale, e compare com os `1093`. Para evitar o corte automático, defina `REMOVER_BORDAS = False`. O upscale e a nitidez são tratamentos visuais, não uma restauração da informação perdida.

## Segurança dos dados

O programa não apaga os arquivos `.ithmb`, mas pode substituir PNGs já existentes com o mesmo caminho e nome. Mantenha uma cópia dos arquivos de entrada e renomeie ou mova a pasta de saída antes de executar novamente se quiser preservar uma exportação anterior.

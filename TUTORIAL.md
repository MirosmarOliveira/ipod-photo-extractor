# Tutorial: extraindo fotos do iPod Nano

[Português](TUTORIAL.md) | [English](TUTORIAL.en.md)

Este tutorial mostra como preparar os arquivos, configurar a pasta de origem e executar [`extrair.py`](extrair.py) no Windows.

## 1. Prepare os arquivos

1. Copie os arquivos `.ithmb` do iPod ou do backup para uma pasta no computador.
2. Não altere o conteúdo dos arquivos. O script espera ler os dados binários diretamente.
3. Guarde uma cópia original em outro local antes de começar.

O programa procura arquivos também em subpastas. O nome precisa conter `1092` ou `1093`; esses códigos determinam as dimensões que o script presume.

## 2. Configure a pasta de origem

Por padrão, o script procura os arquivos `.ithmb` na mesma pasta em que está `extrair.py`. Se quiser usar outra pasta, abra o arquivo em um editor de texto ou no VS Code e localize:

```python
PASTA_ORIGEM = os.path.dirname(os.path.abspath(__file__))
```

Troque a linha pelo diretório onde colocou os `.ithmb`. Por exemplo:

```python
PASTA_ORIGEM = r"D:\Backup iPod"
```

Mantenha o `r` antes das aspas e use o caminho da pasta, não o caminho de um arquivo individual. A saída, por padrão, será criada dentro dessa pasta com o nome `Fotos_Extraidas_HD`.

Se quiser mudar a pasta de saída, altere também a linha `PASTA_SAIDA`, por exemplo:

```python
PASTA_SAIDA = r"D:\Fotos recuperadas"
```

## 3. Confira o Python e instale o Pillow

Abra o PowerShell e verifique se o Python está disponível:

```powershell
python --version
```

Instale a biblioteca Pillow:

```powershell
python -m pip install Pillow
```

Você também pode instalar as dependências listadas no projeto com `python -m pip install -r requirements.txt`.

Se o comando `python` não for reconhecido, instale o Python para Windows e habilite a opção **Add Python to PATH** durante a instalação. Depois, abra uma nova janela do PowerShell.

## 4. Execute o extrator

No PowerShell, navegue até a pasta que contém `extrair.py`. Por exemplo:

```powershell
cd "C:\caminho\para\ipod-photo-extractor"
```

Execute:

```powershell
python .\extrair.py
```

O programa mostrará os `.ithmb` encontrados e quantas imagens completas espera ler de cada arquivo. Ao terminar, deve exibir `Processo finalizado!`.

## 5. Confira as imagens

Abra `Fotos_Extraidas_HD` na pasta definida em `PASTA_ORIGEM`. Cada arquivo de origem terá sua própria subpasta, por exemplo:

```text
Fotos_Extraidas_HD
├── F1092_1
│   ├── foto_0001.png
│   └── ...
└── F1093_1
    ├── foto_0001.png
    └── ...
```

As imagens `1092` são miniaturas de 80 × 80 pixels. As imagens `1093` são lidas como 512 × 512 pixels e, com as configurações padrão, podem ter as bordas pretas removidas, ser ampliadas em 2x e receber nitidez. A ampliação pode resultar em dimensões menores que 1024 × 1024 se a remoção de bordas tiver cortado a imagem primeiro.

## 6. Ajuste o tratamento (opcional)

No início de `extrair.py`, altere as opções conforme necessário:

```python
FATOR_ESCALA = 2
REMOVER_BORDAS = True
APLICAR_NITIDEZ = True
```

- Para não cortar possíveis bordas pretas, defina `REMOVER_BORDAS = False`.
- Para ampliar as imagens `1093` em 3x, defina `FATOR_ESCALA = 3`.
- Para não aplicar a máscara de nitidez após a ampliação, defina `APLICAR_NITIDEZ = False`.
- Para manter o tamanho original das imagens `1093`, use `FATOR_ESCALA = 1`.

As opções de escala e nitidez não ampliam as miniaturas `1092`. Depois de alterar uma configuração, execute o script novamente. Como arquivos de saída com o mesmo nome são sobrescritos, mova ou renomeie a pasta de saída anterior se quiser guardá-la.

## 7. Usar `executar.bat` (opcional)

Também é possível dar dois cliques em `executar.bat`. Ele usa o Python disponível no `PATH` e tenta instalar o Pillow caso esteja faltando. Se o comando `python` não estiver disponível, siga as instruções de instalação acima ou use o PowerShell com o caminho completo para o Python.

## Problemas comuns

| Mensagem ou sintoma | O que verificar |
| --- | --- |
| `python` não é reconhecido | Instalação do Python e opção de adicioná-lo ao `PATH`; reabra o PowerShell. |
| `No module named PIL` | Instale Pillow com `python -m pip install Pillow` no mesmo Python que executa o script. |
| Nenhum arquivo encontrado | Caminho em `PASTA_ORIGEM`, localização dos arquivos e extensão `.ithmb`. |
| `[PULADO] Formato desconhecido` | O nome não contém `1092` nem `1093`; confirme o código e o formato antes de qualquer alteração. |
| Imagens corrompidas, cores estranhas ou dimensões inesperadas | O script pressupõe RGB565 little-endian e dimensões fixas para cada código. Arquivos com outro formato não são compatíveis com essas suposições. |
| Fotos com bordas ou conteúdo cortado | Compare os resultados e, se necessário, desative `REMOVER_BORDAS`. |

## Observações importantes

- O processamento é feito em blocos consecutivos; bytes insuficientes para completar a última imagem são ignorados.
- Os arquivos de entrada não são removidos nem alterados.
- Os PNGs existentes podem ser sobrescritos ao executar o programa novamente.
- O upscale cria pixels interpolados: não transforma uma miniatura em uma foto original de alta resolução.

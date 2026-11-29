# Conferência por amostra: Coqueluche

Situação em 29/11/2026. Não houve comparação com outro método (como o pacote microdatasus): para este agravo, a validação é a conferência do dicionário linha por linha mais esta conferência por amostra.

## Método

O método é o mesmo da versão 1.0 (`relatorio-conferencia-amostra.md`) e dos outros agravos novos.

- **Arquivo:** `COQUBR24.dbc` (público, DATASUS), com 25.984 notificações. É o ano com mais notificações entre os arquivos disponíveis (2022 a 2024).
- **Unidade:** a célula, isto é, um registro em uma coluna cujo código a ferramenta traduziu. Ficam de fora:
  - os campos vazios;
  - as datas;
  - os textos livres e as contagens;
  - os códigos sem tradução, entre eles os que saem como "Inconsistência/Não Preenchido".
- **Tamanho e cotas:** 100 células:
  - 60 em listas de códigos;
  - 8 em CNES/CBO (unidade notificadora e ocupação);
  - 8 em idade;
  - 8 em município;
  - 6 em UF;
  - 10 em colunas extras (região e macrorregião de saúde).
- **Sorteio:** uniforme dentro de cada tipo (amostragem por reservatório), com o gerador mulberry32 e a semente fixa 20261129. Comando: `node validacao/amostra.js --agravo coqueluche --arquivo dados_publicos/coqueluche/COQUBR24.dbc --semente 20261129`, com o dicionário já conferido (commit `7298fab`).
- **Conferência:** feita às claras pelo Rubens Araujo da Silva Junior, em 29/11/2026, contra os documentos oficiais de `docs/fontes`. A planilha está em `docs/validacao/amostra-conferencia-coqueluche.xlsx`.
- **Estatística:** taxa de erro com intervalo de confiança de 95% exato (Clopper-Pearson).

## Resultado

| Células conferidas | Corretas | Erros | Taxa de erro | IC 95% |
|---|---|---|---|---|
| 100 | 100 | 0 | 0% | 0% a 3,62% |

Nenhuma divergência foi encontrada. A amostra incluiu:

- a unidade sentinela, o contato e as doses de vacina;
- os sinais e sintomas (tosse paroxística, guincho, cianose, vômitos, apneia e temperatura);
- as complicações;
- a hospitalização, o antibiótico, a coleta de material e a cultura;
- as medidas de controle e os comunicantes;
- a classificação final, o critério e a evolução.

## Outras verificações

- **Dicionário:** conferido pelo Rubens na planilha `docs/conferencia/conferencia-coqueluche.xlsx` em 29/11/2026, com todas as pendências aprovadas sem correção.
- **Fontes:**
  - fonte principal: o dicionário de dados de coqueluche (revisado em fevereiro de 2012) do pacote Docs_TAB_SINAN do DATASUS;
  - apoio: a ficha (2006) e o CoqueNET.def do TabWin.
- **Teste no navegador** (Microsoft Edge, ferramenta empacotada): o COQUBR24 inteiro foi processado sem erros na página e sem nenhuma conexão de rede.
- **Inconsistências de 2022 a 2024:** as principais são:
  - a classificação final "8" (132 registros);
  - códigos de ocupação fora da CBO;
  - poucas unidades fora do CNES.

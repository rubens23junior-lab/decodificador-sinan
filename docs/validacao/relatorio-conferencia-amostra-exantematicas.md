# Conferência por amostra: Doenças exantemáticas (sarampo e rubéola)

Situação em 29/11/2026. Não houve comparação com outro método (como o pacote microdatasus): para este agravo, a validação é a conferência do dicionário linha por linha mais esta conferência por amostra.

## Método

O método é o mesmo da versão 1.0 (`relatorio-conferencia-amostra.md`) e dos outros agravos novos.

- **Arquivo:** `EXANBR22.dbc` (público, DATASUS), com 4.101 notificações. É o ano com mais notificações entre os arquivos disponíveis (2022 a 2024).
- **Unidade:** a célula, isto é, um registro em uma coluna cujo código a ferramenta traduziu. Ficam de fora:
  - os campos vazios;
  - as datas;
  - os textos livres;
  - os códigos sem tradução, entre eles os que saem como "Inconsistência/Não Preenchido".
- **Tamanho e cotas:** 100 células:
  - 60 em listas de códigos;
  - 8 em CNES/CBO (unidade notificadora e ocupação);
  - 8 em idade;
  - 8 em município;
  - 6 em UF;
  - 10 em colunas extras (região e macrorregião de saúde).
- **Sorteio:** uniforme dentro de cada tipo (amostragem por reservatório), com o gerador mulberry32 e a semente fixa 20261129. Comando: `node validacao/amostra.js --agravo exantematicas --arquivo dados_publicos/exantematicas/EXANBR22.dbc --semente 20261129`, com o dicionário já conferido (commit `37d4495`).
- **Conferência:** feita às claras pelo Rubens Araujo da Silva Junior, em 29/11/2026, contra os documentos oficiais de `docs/fontes`. A planilha está em `docs/validacao/amostra-conferencia-exantematicas.xlsx`.
- **Estatística:** taxa de erro com intervalo de confiança de 95% exato (Clopper-Pearson).

## Resultado

| Células conferidas | Corretas | Erros | Taxa de erro | IC 95% |
|---|---|---|---|---|
| 100 | 100 | 0 | 0% | 0% a 3,62% |

Nenhuma divergência foi encontrada. A amostra incluiu:

- o tipo de suspeita (sarampo ou rubéola) e a vacinação;
- os sinais e sintomas (tosse, coriza, conjuntivite, artralgia e dor retro-ocular);
- os resultados das sorologias de sarampo, rubéola e outras exantemáticas (S1, S2 e re-teste);
- as amostras para isolamento viral;
- o bloqueio vacinal;
- a classificação final, o critério, a classificação do caso descartado e a evolução.

## Outras verificações

- **Dicionário:** conferido pelo Rubens na planilha `docs/conferencia/conferencia-exantematicas.xlsx` em 29/11/2026, com todas as pendências aprovadas sem correção; a aba de colunas foi aprovada por ele no chat no mesmo dia.
- **Fontes:**
  - fonte principal: o dicionário de dados de doenças exantemáticas (revisado em março de 2012) do pacote Docs_TAB_SINAN do DATASUS;
  - apoio: a ficha (2006) e o ExantNET.def do TabWin.
- **Limitação conhecida:** na etiologia viral, o código 10 ("Não detectado") fica gravado como "1" no arquivo, porque a coluna tem um caractere; o rótulo diz isso explicitamente (decisão do Rubens).
- **Teste no navegador** (Microsoft Edge, ferramenta empacotada): o EXANBR24 inteiro foi processado sem erros na página e sem nenhuma conexão de rede.
- **Inconsistências de 2022 a 2024:** as principais são:
  - a classificação final "8" (127 registros);
  - códigos de ocupação fora da CBO;
  - poucas unidades fora do CNES.

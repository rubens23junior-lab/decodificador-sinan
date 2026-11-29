# Decodificador de notificações do SINAN

Ferramenta gratuita que recebe um arquivo público de notificações do SINAN, baixado do DATASUS, e devolve uma planilha com os códigos traduzidos para linguagem legível, conforme o dicionário de dados oficial. Todo o processamento acontece no navegador: os dados não saem do computador.

**Versão 1.2.0** (29/11/2026). Autor: Rubens Araujo da Silva Junior.

A versão 1.2.0 traz duas mudanças:

- **30 agravos.** Entram as doenças exantemáticas (sarampo e rubéola) e a coqueluche, no grupo "Doenças imunopreveníveis". Os dois dicionários foram conferidos linha por linha, e uma amostra de 100 células de cada um foi conferida à mão, sem nenhum erro.
- **Arquivos prontos para análise em R, Python ou Stata.** Além de Excel e CSV, a saída pode ser em Parquet (R, Python e outros programas; pequeno e rápido de abrir, o mais indicado para arquivos grandes), Stata (.dta, que também abre no R e no Python) ou RDS (só no R). Nesses formatos, as categorias já saem traduzidas (fator no R, rótulos de valor no Stata), as datas como datas e a idade em anos como número. No arquivo nacional de dengue de 2025 (1,6 milhão de notificações), o Parquet ficou com 65 MB, contra 1,3 GB do CSV.

A versão 1.1.2 trouxe três mudanças:

- **Escolha do agravo por lista com busca.** Basta digitar parte do nome (sem precisar de acento) ou clicar no campo para ver a lista inteira, separada por grupo.
- **Arquivos de dengue da ficha antiga (2000 a 2013) não são decodificados.** Os dicionários de dados desse período não são disponibilizados, e algumas colunas de mesmo nome tinham outro significado (por exemplo, a classificação final). Nas versões 1.1.0 e 1.1.1, os arquivos de 2007 a 2013 eram aceitos e algumas colunas saíam com a tradução errada, sem aviso. Agora o programa avisa de que ano são as notificações e não gera planilha. O mesmo vale para a chikungunya. Ver o [levantamento](docs/levantamento-dengue-anos-antigos.md).
- **Exportações do Sinan com dados que identificam a pessoa.** Os campos comuns às fichas de notificação individual (nome, Cartão SUS, endereço, telefone e outros) foram transcritos do dicionário oficial e conferidos, para todos os agravos. Por padrão, os dados que identificam a pessoa não vão para a planilha. A opção "Incluir os dados que identificam a pessoa", desmarcada no início, é para quem trabalha na vigilância e precisa deles. Os arquivos públicos do DATASUS não trazem esses dados.

A versão 1.1.1 mudou só a escolha do agravo na tela: primeiro aparecem os grupos, e ao clicar num grupo aparecem os agravos dele. A decodificação e os dicionários são os mesmos da 1.1.0.

A versão 1.1.0 passa de 5 para 28 agravos. O programa de decodificação é o mesmo da 1.0, com regras novas para situações que aparecem nos arquivos dos novos agravos (ver [requisitos, seção 6.2](docs/requisitos.md)). Os 5 agravos da 1.0 ganharam a busca do CNES com zeros à esquerda e as ocupações especiais do Sinan (como ESTUDANTE e DONA DE CASA, códigos 999991 e 999992), que não estão na CBO. A versão 1.0.0 é a registrada no INPI e descrita no artigo.

## Agravos disponíveis

Cada dicionário foi transcrito das fontes oficiais de [docs/fontes](docs/fontes) e conferido linha por linha pelo Rubens (data entre parênteses).

| Grupo | Agravos |
|---|---|
| Arboviroses | Dengue, Chikungunya, Zika (01/11/2026) |
| Outras doenças transmitidas por vetores | Leishmaniose Tegumentar Americana, Leishmaniose Visceral (01/11/2026); Doença de Chagas aguda, Malária (14/11/2026); Febre maculosa (21/11/2026) |
| Zoonoses e acidentes com animais | Leptospirose, Acidentes por animais peçonhentos (20/11/2026); Atendimento antirrábico humano (21/11/2026) |
| HIV | HIV em adulto, HIV em criança, HIV em criança exposta, HIV em gestante (20/11/2026) |
| Sífilis | Sífilis adquirida, Sífilis em gestante, Sífilis congênita (18/11/2026) |
| Toxoplasmoses | Toxoplasmose gestacional, Toxoplasmose congênita (21/11/2026) |
| Hepatites, meningite, tuberculose, hanseníase e tétano | Hepatites virais, Meningite (19/11/2026); Tuberculose (20/11/2026); Hanseníase, Tétano acidental, Tétano neonatal (16/11/2026) |
| Doenças imunopreveníveis | Doenças exantemáticas (sarampo e rubéola), Coqueluche (29/11/2026) |
| Violência e surtos | Violência interpessoal/autoprovocada (10/11/2026); Surto de doenças transmitidas por alimentos (DTA) (19/11/2026) |

Na tela, o agravo é escolhido numa lista com busca: digite parte do nome ou clique no campo para ver a lista, separada por esses grupos.

## Validação

- **Os 5 agravos da 1.0:** a ferramenta foi comparada com o pacote microdatasus, e uma amostra de 500 células foi conferida à mão. O resultado foi 0 erros de tradução (IC 95%: 0% a 0,74%). Ver [comparação](docs/validacao/relatorio-comparacao-microdatasus.md) e [conferência por amostra](docs/validacao/relatorio-conferencia-amostra.md).
- **Os 25 agravos que entraram depois da 1.0** (23 na 1.1.0, mais doenças exantemáticas e coqueluche na 1.2.0): em cada um, uma amostra de 100 células de um arquivo público foi conferida à mão, com 0 erros em todos (IC 95% de cada agravo: 0% a 3,62%; no total, 0 erros em 2.500 células, IC 95%: 0% a 0,15%). Chagas e malária também foram comparados com o microdatasus, sem nenhum erro da ferramenta. Os relatórios de cada agravo estão em [docs/validacao](docs/validacao/).

![Tela da ferramenta](docs/imagens/tela-opcoes.png)

## Para quem vai usar

1. Descompacte `decodificador-sinan-<versão>.zip`.
2. Dê dois cliques em `decodificador-sinan/index.html` (Chrome ou Edge). Não precisa de internet.
3. Escolha o agravo e o arquivo (DBC do DATASUS, DBF ou CSV), ajuste as opções e clique em "Processar e baixar a planilha".

Para analisar no R, Stata ou Python, escolha a saída em Parquet, Stata (.dta) ou RDS (só R): o arquivo já vem com as colunas no tipo certo. No Excel e no CSV, marque "Formato para análise" para ter nomes de coluna do SINAN em minúsculas, a idade em anos como número e um CSV no padrão internacional.

Instruções completas, com fotos de cada passo, no [guia de uso em PDF](docs/guia-de-uso.pdf). O resumo em texto está em [docs/LEIA-ME.txt](docs/LEIA-ME.txt). Os dois vão dentro do pacote. A pasta `exemplos/` tem arquivos fictícios para experimentar.

## Organização das pastas

| Pasta | Conteúdo |
|---|---|
| `docs/` | Requisitos, fontes oficiais (`docs/fontes`, uma pasta por agravo), inventário das fontes (um por agravo novo), conferência dos dicionários, validação (`docs/validacao`), relatório de testes e de desempenho |
| `validacao/` | Scripts da validação: comparação com o microdatasus (R) e conferência por amostra |
| `src/leitura/` | Leitura de DBC, DBF e CSV |
| `src/decodificacao/` | Tradução dos códigos e regras especiais (datas, idade) |
| `src/saida/` | Geração de Excel, CSV, Parquet, Stata e RDS |
| `src/interface/` | Tela e processamento em segundo plano |
| `dicionarios/` | Dicionários por agravo (JSON) e tabelas de apoio (IBGE, DATASUS, CNES, CBO, ocupações do Sinan, CID-10) |
| `ferramentas/` | Programas de apoio ao desenvolvimento |
| `testes/` | Testes automáticos, somente com arquivos fictícios |
| `exemplos/` | Arquivos fictícios de demonstração |
| `dados_publicos/` | Arquivos reais do DATASUS, em uma pasta por agravo (como em `docs/fontes`), só no computador do desenvolvedor. **Não entra no Git nem na versão distribuída** |

## Para quem desenvolve

Requer Git, Node.js e, para o teste no navegador, o Microsoft Edge.

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências (esbuild e fflate) |
| `npm test` | Roda os testes automáticos |
| `npm run verificar` | Verifica os dicionários e as tabelas |
| `npm run conferencia` | Gera a planilha de conferência do dicionário de dengue (outros agravos: `node ferramentas/gerar-conferencia.js dicionarios/<agravo>.json`) |
| `npm run exemplos` | Gera os arquivos fictícios de exemplo |
| `npm run construir` | Monta `dist/decodificador-sinan/` e o `.zip` de distribuição |
| `npm run testar-navegador` | Abre a ferramenta no Edge, processa um exemplo e confere que não houve conexão de rede |
| `node ferramentas/decodificar.js <arquivo> --uf 33` | Processa um arquivo pelo terminal (saída em `dados_publicos/saida/`) |

Para acrescentar um agravo: transcrever o dicionário em `dicionarios/<agravo>.json` a partir dos documentos de `docs/fontes` (os programas que montaram os dicionários dos agravos novos estão em `ferramentas/geradores-dicionarios`), rodar `npm run verificar`, gerar e conferir a planilha de conferência e marcar o dicionário como conferido. Só dicionários conferidos entram no pacote.

Relatórios: [testes](docs/relatorio-testes.md), [desempenho](docs/desempenho.md), [inventário das fontes](docs/inventario-fontes.md), [validação](docs/validacao/).

## Como citar

Os dados para citação estão em [CITATION.cff](CITATION.cff). O código está arquivado no Zenodo. O DOI geral, que aponta sempre para a versão mais recente, é [10.5281/zenodo.24245071](https://doi.org/10.5281/zenodo.24245071). DOIs de cada versão: 1.0.1 [10.5281/zenodo.24245072](https://doi.org/10.5281/zenodo.24245072); 1.1.1 [10.5281/zenodo.24420018](https://doi.org/10.5281/zenodo.24420018); 1.1.2 [10.5281/zenodo.24502709](https://doi.org/10.5281/zenodo.24502709); 1.2.0 [10.5281/zenodo.24659849](https://doi.org/10.5281/zenodo.24659849). A versão 1.1.0, substituída pela 1.1.1 no mesmo dia, não foi arquivada no Zenodo.

SILVA JUNIOR, R. A. **Decodificador de notificações do SINAN**. Versão 1.2.0. 2026. Zenodo. DOI: 10.5281/zenodo.24659849. Programa de computador registrado no INPI (versão 1.0.0), processo BR512026010321-5.

## Licença

Copyright (C) 2026 Rubens Araujo da Silva Junior.

Este programa é software livre: você pode redistribuí-lo e modificá-lo nos termos da Licença Pública Geral GNU (GNU GPL), versão 3 ou, a seu critério, qualquer versão posterior, publicada pela Free Software Foundation. Ele é distribuído na esperança de ser útil, mas SEM NENHUMA GARANTIA, nem mesmo a garantia implícita de COMERCIALIZAÇÃO ou de ADEQUAÇÃO A UM FIM ESPECÍFICO. O texto completo da licença, em inglês, está em [LICENSE](LICENSE).

Em termos simples: qualquer pessoa pode usar, copiar, estudar e modificar a ferramenta, mas quem distribuir uma versão modificada precisa manter o aviso de autoria e liberar o código dessa versão sob a mesma licença.

Registro no INPI: programa de computador "Decodificador de notificações do SINAN", versão 1.0.0, processo BR512026010321-5 (certificado expedido em 10/11/2026).

Código de terceiros incluído:

- **fflate** 0.8.2, de Arjun Barrett, sob a licença MIT (compactação dos arquivos Excel, do RDS e da tabela do CNES).
- **hyparquet-writer** 0.18.0 e **hyparquet** 1.32.0, da Hyperparam, sob a licença MIT (gravação dos arquivos Parquet).
- **blast.c**, de Mark Adler (contrib/blast do zlib), adaptado para JavaScript em `src/leitura/blast.js`, sob a licença zlib (descompactação dos arquivos DBC).

As licenças são compatíveis com a GPL, e os avisos originais estão mantidos no código.

// Gera dicionarios/coqueluche.json a partir das fontes oficiais de docs/fontes/coqueluche
// e do CoqueNET.def do TabWin. Campos da notificação e internos copiados da leptospirose
// (dicionário conferido, mesma estrutura do Sinan NET), como na febre maculosa.
// Atenção: depois da conferência do Rubens, as correções vão direto no JSON; não rodar de novo.
import { readFileSync, writeFileSync } from 'node:fs';
const raiz = decodeURIComponent(new URL('../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const lept = JSON.parse(readFileSync(`${raiz}dicionarios/leptospirose.json`, 'utf8'));
const fmac = JSON.parse(readFileSync(`${raiz}dicionarios/febre-maculosa.json`, 'utf8'));
const anim = JSON.parse(readFileSync(`${raiz}dicionarios/animais-peconhentos.json`, 'utf8'));
const copia = (n) => structuredClone(lept.colunas.find((x) => x.nome === n));
const REGRA = 'Códigos que o campo não comporta saem como "Inconsistência/Não Preenchido" (regra geral do Rubens, 16/11/2026).';
const fora = (campo, comporta) => ({ rotulo: 'Inconsistência/Não Preenchido', motivo: `Código sem fonte oficial: o campo ${campo} só comporta ${comporta}` });
const cats = (pares) => pares.map(([k, r]) => ({ codigos: Array.isArray(k) ? k : [k], rotulo: r }));
const PACOTE = 'Pacote de documentação do TAB_SINAN (Docs_TAB_SINAN/Documentação/AGRAVOS), baixado pelo Rubens do site do DATASUS (informação dele, 13/11/2026); copiado para o projeto em 29/11/2026';
const FORA_ARQ = 'Não vem nos arquivos públicos do DATASUS (COQUBR22 a 24); incluída para arquivos exportados do próprio Sinan (regra do Rubens para colunas do dicionário oficial fora do arquivo, 19/11/2026).';

const fontes = {
  DICCOQU: { documento: 'Dicionário de Dados – Sinan NET – versão 5.0 – Coqueluche (campos 31 a 64)', orgao: 'Ministério da Saúde / SVS / DEVEP / CIEVS / GT-Sinan',
    data: `Revisado em fevereiro/2012 (rodapé). ${PACOTE}.`, arquivo: 'docs/fontes/coqueluche/COQUEN_DIC_DADOS.pdf' },
  FICHACOQU: { documento: 'Ficha de Investigação – Coqueluche – Sinan NET', orgao: 'Ministério da Saúde / SVS', data: `SVS 09/06/2006 (rodapé). ${PACOTE}.`, arquivo: 'docs/fontes/coqueluche/COQUEN_FICHA.pdf' },
  INSTCOQU: { documento: 'Coqueluche – Instruções para preenchimento – Ficha de investigação – Sinan NET', orgao: 'Ministério da Saúde / SVS', data: `${PACOTE}.`, arquivo: 'docs/fontes/coqueluche/COQUEN_INSTRUCIONAL.pdf' },
  TABCOQU: { documento: 'Arquivo de definições do TabWin para investigação de coqueluche (CoqueNET.def) e conversões (Sim_nao, Localconcnet, Doses, Posnegnr, 012ign, Medprev, Classifi, Confdesca)', orgao: 'Ministério da Saúde / GT-Sinan',
    data: 'Pacote TAB_SINANNET do DATASUS.', arquivo: 'docs/fontes/tabelas-apoio/TAB_SINANNET/CoqueNET.def' },
  CID10_TABWIN: structuredClone(fmac.fontes.CID10_TABWIN),
  DICANIM: structuredClone(anim.fontes.DICANIM),
};
for (const [id, f] of Object.entries(lept.fontes)) if (!/LEPT$/.test(id)) fontes[id] = f;

const listas = { sn9: cats([['1', 'Sim'], ['2', 'Não'], ['9', 'Ignorado']]) };

const col = {};
for (const n of ['TP_NOT', 'DT_NOTIFIC', 'SEM_NOT', 'NU_ANO', 'SG_UF_NOT', 'ID_MUNICIP', 'ID_REGIONA', 'ID_UNIDADE', 'DT_SIN_PRI', 'SEM_PRI', 'ANO_NASC', 'NU_IDADE_N', 'CS_SEXO', 'CS_GESTANT', 'CS_RACA', 'CS_ESCOL_N', 'SG_UF', 'ID_MN_RESI', 'ID_RG_RESI', 'ID_PAIS',
  'NDUPLIC_N', 'DT_DIGITA', 'DT_TRANSUS', 'DT_TRANSDM', 'DT_TRANSSM', 'DT_TRANSRM', 'DT_TRANSRS', 'DT_TRANSSE', 'NU_LOTE_V', 'NU_LOTE_H', 'CS_FLXRET', 'FLXRECEBI', 'MIGRADO_W']) col[n] = copia(n);
for (const cat of col.CS_ESCOL_N.categorias) if (cat.fonte === 'FICHALEPT') Object.assign(cat, { fonte: 'FICHACOQU', local: 'p. 1, campo 14' });
col.CS_ESCOL_N.observacao = (col.CS_ESCOL_N.observacao || '').replace(/ficha de leptospirose/g, 'ficha de coqueluche');
col.NU_LOTE_I = { ...structuredClone(anim.colunas.find((x) => x.nome === 'NU_LOTE_I')),
  observacao: 'O dicionário da coqueluche não descreve esta coluna interna do Sinan; o rótulo vem do dicionário de animais peçonhentos (mesmo sistema). Nos arquivos vem "0000000" ou em branco. Fica como veio.' };

col.ID_AGRAVO = { nome: 'ID_AGRAVO', fonte: 'FICHACOQU', local: 'p. 1, campo 2 (Código CID10)', rotulo: 'Agravo', tipo: 'categorico',
  categorias: [{ codigos: ['A379', 'A37.9', 'A 37.9', 'A 3 7. 9'], rotulo: 'Coqueluche não especificada', fonte: 'CID10_TABWIN', local: 'CID10_01.CNV, código A379' }],
  observacao: "A ficha mostra 'Coqueluche' com o CID 'A 37.9'; no arquivo vem 'A379'. Rótulo da CID-10 (tabela do TabWin), como o Rubens decidiu na meningite (19/11/2026)." };

const D = (nome, local, rotulo, tipo, extra = {}) => ({ nome, fonte: 'DICCOQU', local, rotulo, tipo, ...extra });
const L = (nome, local, rotulo, campo, obs) => D(nome, local, rotulo, 'categorico', { lista: 'sn9', fora_do_campo: fora(campo, '1, 2 e 9'), observacao: [obs, REGRA].filter(Boolean).join(' ') });
const C = (nome, local, rotulo, pares, campo, comporta, obs) => D(nome, local, rotulo, 'categorico', { categorias: cats(pares), fora_do_campo: fora(campo, comporta), observacao: [obs, REGRA].filter(Boolean).join(' ') });
const SO_EXPORT = { so_em_exportacoes: true };

col.DT_INVEST = D('DT_INVEST', 'p. 1, campo 31', 'Data da investigação', 'data');
col.ID_OCUPA_N = { ...copia('ID_OCUPA_N'), fonte: 'DICCOQU', local: 'p. 2, campo 32' };
col.ANT_SENTIN = L('ANT_SENTIN', 'p. 2, campo 33', 'A unidade notificante é sentinela?', 33);
col.FC_CONTATO = C('FC_CONTATO', 'p. 2, campo 34', 'Contato com caso suspeito ou confirmado de coqueluche (até 14 dias antes do início dos sinais e sintomas)',
  [['1', 'Domicílio'], ['2', 'Vizinhança'], ['3', 'Trabalho'], ['4', 'Creche/Escola'], ['5', 'Posto de Saúde/Hospital'], ['6', 'Outro Estado/Município'], ['7', 'Outro'], ['8', 'Sem história de contato'], ['9', 'Ignorado']], 34, '1 a 9',
  'Rótulos da ficha. O Localconcnet.cnv do TabWin traz os mesmos códigos.');
col.OUT_CONTAT = D('OUT_CONTAT', 'p. 2, campo 34', 'Contato: outro local (especificar)', 'texto', { observacao: 'Texto livre; fica como veio.' });
const contato = [
  D('NM_CONTATO', 'p. 3, campo 35', 'Nome do contato', 'texto', { identifica: true, ...SO_EXPORT, observacao: `Dado que identifica pessoa (o contato). ${FORA_ARQ}` }),
  D('END_CONTAT', 'p. 3, campo 36', 'Endereço do contato', 'texto', { identifica: true, ...SO_EXPORT, observacao: `Dado que identifica pessoa (endereço do contato). ${FORA_ARQ}` }),
];
col.CS_VAC_N = C('CS_VAC_N', 'p. 3, campo 37', 'Nº de doses da vacina tríplice (DTP) ou tetravalente (DTP+Hib)',
  [['1', 'Uma'], ['2', 'Duas'], ['3', 'Três'], ['4', 'Três + um reforço'], ['5', 'Três + dois reforços'], ['6', 'Nunca vacinado'], ['9', 'Ignorado']], 37, '1 a 6 e 9', 'Rótulos da ficha.');
col.DT_ULT_DOS = D('DT_ULT_DOS', 'p. 3, campo 38', 'Data da última dose', 'data');
col.DT_CATARRA = D('DT_CATARRA', 'p. 3, campo 39', 'Data do início da tosse', 'data');
const SINAIS = [['CS_TOSSE_E', 'tosse'], ['CS_TOSSE_P', 'tosse paroxística'], ['CS_CRISE', 'respiração ruidosa ao final da crise de tosse (guincho)'], ['CS_CIANOSE', 'cianose'], ['CS_VOMITOS', 'vômitos'], ['CS_APNEIA', 'apneia'],
  ['CS_TEMP37', 'temperatura < 38 ºC'], ['CS_TEMP_38', 'temperatura ≥ 38 ºC'], ['CS_OUT_SIN', 'outros']];
for (const [n, r] of SINAIS) col[n] = L(n, n === 'CS_OUT_SIN' ? 'p. 5, campo 40' : 'p. 4, campo 40', `Sinais e sintomas: ${r}`, 40,
  n === 'CS_TOSSE_E' ? 'Rótulo do DICCOQU e da ficha ("Tosse"); o CoqueNET.def do TabWin chama a coluna de "Tosse expectoração".' : n === 'CS_TEMP37' ? 'O DICCOQU e a ficha dizem "< 38ºC"; o TabWin diz "até 38ºC".' : undefined);
col.NM_OUT_SIN = D('NM_OUT_SIN', 'p. 5, campo 40', 'Sinais e sintomas: outros (especificar)', 'texto', { observacao: 'Texto livre; fica como veio.' });
for (const [n, r] of [['CS_PNEUMON', 'pneumonia ou broncopneumonia'], ['CS_ENCEFAL', 'encefalopatia (convulsões)'], ['CS_DESITRA', 'desidratação'], ['CS_OTITE', 'otite'], ['CS_DESNUTR', 'desnutrição'], ['CS_OUT_COM', 'outras']]) {
  col[n] = L(n, 'p. 5, campo 41', `Complicações: ${r}`, 41);
}
col.NM_OUT_COM = D('NM_OUT_COM', 'p. 5, campo 41', 'Complicações: outras (especificar)', 'texto', { observacao: 'Texto livre; fica como veio.' });
col.CS_HOSPITA = L('CS_HOSPITA', 'p. 5, campo 42', 'Ocorreu hospitalização', 42);
col.DT_INTERNA = D('DT_INTERNA', 'p. 5, campo 43', 'Data da internação', 'data');
col.COD_UF_HOS = D('COD_UF_HOS', 'p. 6, campo 44', 'UF do hospital', 'uf', { observacao: 'O DICCOQU fala em sigla, mas o arquivo traz o código numérico da UF (IBGE); o nome da UF vem da tabela do IBGE.' });
col.COD_MUN_HO = D('COD_MUN_HO', 'p. 6, campo 45', 'Município do hospital', 'municipio');
const hospUn = D('COD_HOSP', 'p. 6, campo 46', 'Hospital (CNES)', 'tabela', { tabela: 'cnes', ...SO_EXPORT, observacao: `Sai o nome do estabelecimento pelo CNES. ${FORA_ARQ}` });
col.CS_ANTIBIO = L('CS_ANTIBIO', 'p. 6, campo 47', 'Utilizou antibiótico', 47);
col.DT_ADM_ANT = D('DT_ADM_ANT', 'p. 6, campo 48', 'Data da administração do antibiótico', 'data');
col.CS_COLETA = L('CS_COLETA', 'p. 6, campo 49', 'Coleta de material da nasofaringe', 49);
col.DT_COLETA = D('DT_COLETA', 'p. 7, campo 50', 'Data da coleta do material', 'data');
col.CS_CULTURA = C('CS_CULTURA', 'p. 7, campo 51', 'Resultado da cultura', [['1', 'Positiva'], ['2', 'Negativa'], ['3', 'Não realizada'], ['9', 'Ignorado']], 51, '1, 2, 3 e 9',
  'Cultura do material da nasofaringe (Bordetella pertussis), como descreve o DICCOQU.');
col.MED_IDEN_C = L('MED_IDEN_C', 'p. 7, campo 52', 'Realizada identificação dos comunicantes íntimos', 52);
col.MED_QUAN_C = D('MED_QUAN_C', 'p. 7, campo 53', 'Número de comunicantes íntimos identificados', 'numero', { observacao: 'Fica como veio.' });
col.MED_CASO_S = C('MED_CASO_S', 'p. 7, campo 54', 'Casos secundários confirmados entre os comunicantes', [['0', 'Nenhum'], ['1', 'Um'], ['2', 'Dois ou mais'], ['9', 'Ignorado']], 54, '0, 1, 2 e 9');
col.COLET_COMU = L('COLET_COMU', 'p. 8, campo 55', 'Realizada coleta de material da nasofaringe dos comunicantes', 55);
col.QUAN_COMUN = D('QUAN_COMUN', 'p. 8, campo 56', 'Número de comunicantes com coleta de material', 'numero', { observacao: 'Fica como veio.' });
col.QUAN_POSIT = D('QUAN_POSIT', 'p. 8, campo 57', 'Número de comunicantes com cultura positiva', 'numero', { observacao: 'Fica como veio.' });
col.MED_BLOQUE = C('MED_BLOQUE', 'p. 8, campo 58', 'Medidas de prevenção/controle', [['1', 'Bloqueio vacinal'], ['2', 'Quimioprofilaxia'], ['3', 'Ambos'], ['4', 'Não'], ['9', 'Ignorado']], 58, '1 a 4 e 9');
col.CLASSI_FIN = C('CLASSI_FIN', 'p. 8, campo 59', 'Classificação final', [['1', 'Confirmado'], ['2', 'Descartado']], 59, '1 e 2',
  'O DICCOQU e a ficha só listam 1 e 2. O código 8 aparece em 132 registros e sai como "Inconsistência/Não Preenchido", como na leptospirose e na febre maculosa (o Classifi.cnv do TabWin o chama de Inconclusivo).');
col.CRITERIO = C('CRITERIO', 'p. 8, campo 60', 'Critério de confirmação/descarte', [['1', 'Laboratorial'], ['2', 'Clínico-epidemiológico'], ['3', 'Clínico']], 60, '1, 2 e 3',
  'Rótulos da ficha. O DICCOQU chama o código 2 de "Vínculo epidemiológico".');
col.DOENCA_TRA = L('DOENCA_TRA', 'p. 9, campo 61', 'Doença relacionada ao trabalho', 61);
col.EVOLUCAO = C('EVOLUCAO', 'p. 9, campo 62', 'Evolução', [['1', 'Cura'], ['2', 'Óbito por coqueluche'], ['3', 'Óbito por outras causas'], ['9', 'Ignorado']], 62, '1, 2, 3 e 9');
col.DT_OBITO = D('DT_OBITO', 'p. 9, campo 63', 'Data do óbito', 'data');
col.DT_ENCERRA = D('DT_ENCERRA', 'p. 9, campo 64', 'Data do encerramento', 'data');

const ORDEM = ('TP_NOT ID_AGRAVO DT_NOTIFIC SEM_NOT NU_ANO SG_UF_NOT ID_MUNICIP ID_REGIONA ID_UNIDADE DT_SIN_PRI SEM_PRI ANO_NASC NU_IDADE_N CS_SEXO CS_GESTANT CS_RACA CS_ESCOL_N SG_UF ID_MN_RESI ID_RG_RESI ID_PAIS NDUPLIC_N DT_DIGITA DT_TRANSUS DT_TRANSDM DT_TRANSSM DT_TRANSRM DT_TRANSRS DT_TRANSSE NU_LOTE_V NU_LOTE_H CS_FLXRET FLXRECEBI MIGRADO_W '
  + 'DT_INVEST ID_OCUPA_N ANT_SENTIN FC_CONTATO OUT_CONTAT CS_VAC_N DT_ULT_DOS DT_CATARRA CS_TOSSE_E CS_TOSSE_P CS_CRISE CS_CIANOSE CS_VOMITOS CS_APNEIA CS_TEMP37 CS_TEMP_38 CS_OUT_SIN NM_OUT_SIN '
  + 'CS_PNEUMON CS_ENCEFAL CS_DESITRA CS_OTITE CS_DESNUTR CS_OUT_COM NM_OUT_COM CS_HOSPITA DT_INTERNA COD_UF_HOS COD_MUN_HO CS_ANTIBIO DT_ADM_ANT CS_COLETA DT_COLETA CS_CULTURA '
  + 'MED_IDEN_C MED_QUAN_C MED_CASO_S COLET_COMU QUAN_COMUN QUAN_POSIT MED_BLOQUE CLASSI_FIN CRITERIO DOENCA_TRA EVOLUCAO DT_OBITO DT_ENCERRA NU_LOTE_I').split(' ');
const colunas = [];
for (const n of ORDEM) {
  if (!col[n]) throw new Error(n);
  colunas.push(col[n]);
  if (n === 'OUT_CONTAT') colunas.push(...contato);
  if (n === 'COD_MUN_HO') colunas.push(hospUn);
}
for (const k of Object.keys(col)) if (!ORDEM.includes(k)) throw new Error('fora da ordem: ' + k);

const pendencias = [
  { coluna: 'Fontes', descricao: 'Fonte principal: o DICCOQU (dicionário de coqueluche, revisado em fevereiro/2012, do pacote Docs_TAB_SINAN). A ficha é de 2006. O CoqueNET.def do TabWin confirma as colunas e os códigos. Os campos da notificação e internos foram copiados da leptospirose, já conferida. Confirmar.' },
  { coluna: 'CLASSI_FIN', descricao: 'O código 8 aparece em 132 registros; o DICCOQU e a ficha só listam 1 e 2. Sai como "Inconsistência/Não Preenchido", como na leptospirose e na febre maculosa (o TabWin o chama de Inconclusivo). Confirmar.' },
  { coluna: 'CRITERIO', descricao: 'Código 2: a ficha diz "Clínico-epidemiológico" e o DICCOQU, "Vínculo epidemiológico". Entrou o rótulo da ficha. Confirmar.' },
  { coluna: 'MED_CASO_S', descricao: 'O código 3 aparece em 2 registros; o campo só comporta 0, 1, 2 e 9. Sai como "Inconsistência/Não Preenchido". Confirmar.' },
  { coluna: 'CS_TOSSE_E', descricao: 'O DICCOQU e a ficha chamam de "Tosse"; o TabWin chama de "Tosse expectoração". Entrou "Tosse". Confirmar.' },
  { coluna: 'NU_LOTE_I', descricao: 'Coluna interna do Sinan sem descrição no dicionário da coqueluche; rótulo copiado do dicionário de animais peçonhentos. Fica como veio. Confirmar.' },
  { coluna: 'Campos do DICCOQU fora do arquivo', descricao: 'Entraram, pela regra do Rubens: nome e endereço do contato (35 e 36, dados de identificação) e hospital (46). Só aparecem em exportações do Sinan.' },
  { coluna: 'Arquivos', descricao: 'Vieram 2022, 2023 e 2024 (1.878, 1.547 e 25.984 notificações), todos com o código A379.' },
];

const dic = {
  formato: lept.formato,
  agravo: { nome: 'Coqueluche', codigos: ['A379', 'A37.9', 'A 37.9', 'A 3 7. 9'], coluna: 'ID_AGRAVO' },
  versao: 'Dados públicos do DATASUS (arquivos COQUBRxx.dbc), Sinan NET 5.0',
  conferencia: { conferido: false, por: '', data: '', registro: '' },
  convencoes: lept.convencoes, fontes, tabelas: lept.tabelas, listas, colunas, derivadas: structuredClone(lept.derivadas), pendencias,
};
const usadas = new Set([...colunas.flatMap((x) => [x.fonte, ...(x.categorias || []).map((k) => k.fonte)]), ...Object.values(listas).flat().map((k) => k.fonte), ...Object.values(lept.tabelas).map((t) => t.fonte)].filter(Boolean));
for (const f of usadas) if (!fontes[f]) throw new Error('fonte ' + f);
for (const k of Object.keys(fontes)) if (!usadas.has(k) && !['FICHACOQU', 'INSTCOQU', 'TABCOQU'].includes(k)) delete fontes[k];
writeFileSync(`${raiz}dicionarios/coqueluche.json`, JSON.stringify(dic, null, 2) + '\n');
console.log(`coqueluche.json: ${colunas.length} colunas, ${dic.derivadas.length} extras, ${pendencias.length} pendências; fontes: ${Object.keys(fontes).join(' ')}`);

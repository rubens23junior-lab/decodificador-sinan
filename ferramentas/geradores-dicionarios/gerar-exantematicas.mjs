// Gera dicionarios/exantematicas.json (doenças exantemáticas: sarampo e rubéola) a partir
// das fontes oficiais de docs/fontes/exantematicas e do ExantNET.def do TabWin.
// Campos da notificação, internos e de autoctonia copiados da leptospirose (dicionário
// conferido, mesma estrutura do Sinan NET), como na febre maculosa.
// Atenção: depois da conferência do Rubens, as correções vão direto no JSON; não rodar de novo.
import { readFileSync, writeFileSync } from 'node:fs';
const raiz = decodeURIComponent(new URL('../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const lept = JSON.parse(readFileSync(`${raiz}dicionarios/leptospirose.json`, 'utf8'));
const fmac = JSON.parse(readFileSync(`${raiz}dicionarios/febre-maculosa.json`, 'utf8'));
const copia = (n) => structuredClone(lept.colunas.find((x) => x.nome === n));
const REGRA = 'Códigos que o campo não comporta saem como "Inconsistência/Não Preenchido" (regra geral do Rubens, 16/11/2026).';
const fora = (campo, comporta) => ({ rotulo: 'Inconsistência/Não Preenchido', motivo: `Código sem fonte oficial: o campo ${campo} só comporta ${comporta}` });
const cats = (pares) => pares.map(([k, r]) => ({ codigos: Array.isArray(k) ? k : [k], rotulo: r }));
const PACOTE = 'Pacote de documentação do TAB_SINAN (Docs_TAB_SINAN/Documentação/AGRAVOS), baixado pelo Rubens do site do DATASUS (informação dele, 13/11/2026); copiado para o projeto em 29/11/2026';
const FORA_ARQ = 'Não vem nos arquivos públicos do DATASUS (EXANBR22 a 24); incluída para arquivos exportados do próprio Sinan (regra do Rubens para colunas do dicionário oficial fora do arquivo, 19/11/2026).';

const fontes = {
  DICEXAN: { documento: 'Dicionário de Dados – Sinan NET – versão 5.0 – Doenças exantemáticas (campos 31 a 65 e informações complementares)', orgao: 'Ministério da Saúde / SVS / DEVEP / CIEVS / GT-Sinan',
    data: `Revisado em março/2012 (rodapé). ${PACOTE}.`, arquivo: 'docs/fontes/exantematicas/EXANT_DIC_DADOS.pdf' },
  FICHAEXAN: { documento: 'Ficha de Investigação – Doenças exantemáticas febris (sarampo/rubéola) – Sinan NET', orgao: 'Ministério da Saúde / SVS', data: `SVS 13/09/2006 (rodapé). ${PACOTE}.`, arquivo: 'docs/fontes/exantematicas/EXANT_FICHA.pdf' },
  INSTEXAN: { documento: 'Doenças exantemáticas – Instruções para preenchimento – Ficha de investigação – Sinan NET', orgao: 'Ministério da Saúde / SVS', data: `${PACOTE}.`, arquivo: 'docs/fontes/exantematicas/EXANT_INSTRUCIONAL.pdf' },
  TABEXAN: { documento: 'Arquivo de definições do TabWin para investigação de doenças exantemáticas (ExantNET.def) e conversões (Sararube, Sim_nao, Localconnet, Reagente, etioexan, Sinaovac, 72horas, ClasExanNET, CritexanNET, Descexannet, Curaobit, Autoctone)', orgao: 'Ministério da Saúde / GT-Sinan',
    data: 'Atualizado em 27/01/2011, patch 4.2 (cabeçalho do .def); Reagente.cnv revisado pela UT-Sinan em 2019. Pacote TAB_SINANNET do DATASUS.', arquivo: 'docs/fontes/tabelas-apoio/TAB_SINANNET/ExantNET.def' },
  CID10_TABWIN: structuredClone(fmac.fontes.CID10_TABWIN),
};
for (const [id, f] of Object.entries(lept.fontes)) if (!/LEPT$/.test(id)) fontes[id] = f;

const listas = {
  sn9: cats([['1', 'Sim'], ['2', 'Não'], ['9', 'Ignorado']]),
  resultado: cats([['1', 'Reagente'], ['2', 'Não reagente'], ['3', 'Inconclusivo'], ['4', 'Não realizado']]),
};

const col = {};
for (const n of ['TP_NOT', 'DT_NOTIFIC', 'SEM_NOT', 'NU_ANO', 'SG_UF_NOT', 'ID_MUNICIP', 'ID_REGIONA', 'ID_UNIDADE', 'DT_SIN_PRI', 'SEM_PRI', 'ANO_NASC', 'NU_IDADE_N', 'CS_SEXO', 'CS_GESTANT', 'CS_RACA', 'CS_ESCOL_N', 'SG_UF', 'ID_MN_RESI', 'ID_RG_RESI', 'ID_PAIS',
  'NDUPLIC_N', 'DT_DIGITA', 'DT_TRANSUS', 'DT_TRANSDM', 'DT_TRANSSM', 'DT_TRANSRM', 'DT_TRANSRS', 'DT_TRANSSE', 'CS_FLXRET', 'FLXRECEBI', 'MIGRADO_W']) col[n] = copia(n);
for (const cat of col.CS_ESCOL_N.categorias) if (cat.fonte === 'FICHALEPT') Object.assign(cat, { fonte: 'FICHAEXAN', local: 'p. 1, campo 14' });
col.CS_ESCOL_N.observacao = (col.CS_ESCOL_N.observacao || '').replace(/ficha de leptospirose/g, 'ficha de doenças exantemáticas');

col.ID_AGRAVO = { nome: 'ID_AGRAVO', fonte: 'FICHAEXAN', local: 'p. 1, campo 2 (Código CID10)', rotulo: 'Agravo', tipo: 'categorico',
  categorias: [{ codigos: ['B09', 'B 09', 'B 0 9'], rotulo: 'Infecção viral não especificada caracterizada por lesões da pele e membranas mucosas', fonte: 'CID10_TABWIN', local: 'CID10_01.CNV, código B09' }],
  observacao: "A ficha mostra 'Doenças exantemáticas' com o CID 'B 0 9'; no arquivo vem 'B09'. Rótulo da CID-10 (tabela do TabWin), como o Rubens decidiu na meningite (19/11/2026)." };

const D = (nome, local, rotulo, tipo, extra = {}) => ({ nome, fonte: 'DICEXAN', local, rotulo, tipo, ...extra });
const L = (nome, local, rotulo, lista, campo, comporta, obs) => D(nome, local, rotulo, 'categorico', { lista, fora_do_campo: fora(campo, comporta), observacao: [obs, REGRA].filter(Boolean).join(' ') });
const C = (nome, local, rotulo, pares, campo, comporta, obs) => D(nome, local, rotulo, 'categorico', { categorias: cats(pares), fora_do_campo: fora(campo, comporta), observacao: [obs, REGRA].filter(Boolean).join(' ') });
const SO_EXPORT = { so_em_exportacoes: true };

col.CS_SUSPEIT = C('CS_SUSPEIT', 'p. 1, campo 2 (subdivisão do agravo)', 'Caso suspeito de', [['1', 'Sarampo'], ['2', 'Rubéola']], 2, '1 e 2',
  'Identifica se a suspeita na notificação foi de sarampo ou de rubéola (o Sararube.cnv do TabWin traz os mesmos códigos).');
col.DT_INVEST = D('DT_INVEST', 'p. 1, campo 31', 'Data da investigação', 'data');
col.ID_OCUPA_N = { ...copia('ID_OCUPA_N'), fonte: 'DICEXAN', local: 'p. 2, campo 32' };
col.CS_VACINA = L('CS_VACINA', 'p. 2, campo 33', 'Tomou vacina contra sarampo e rubéola (dupla ou tríplice viral)', 'sn9', 33, '1, 2 e 9');
col.DT_DOSE_N = D('DT_DOSE_N', 'p. 2, campo 34', 'Data da última dose da vacina', 'data');
col.CS_FONTE = C('CS_FONTE', 'p. 2, campo 35', 'Contato com caso suspeito ou confirmado de sarampo ou rubéola (até 23 dias antes do início dos sinais e sintomas)',
  [['1', 'Domicílio'], ['2', 'Vizinhança'], ['3', 'Trabalho'], ['4', 'Creche/Escola'], ['5', 'Posto de Saúde/Hospital'], ['6', 'Outro Estado/Município'], ['7', 'Sem história de contato'], ['8', 'Outro país'], ['9', 'Ignorado']], 35, '1 a 9',
  'Rótulos da ficha (no PDF do DICEXAN as categorias aparecem cortadas). O Localconnet.cnv do TabWin traz os mesmos códigos.');
const contato = [
  D('NM_FONTE', 'p. 3, campo 36', 'Nome do contato', 'texto', { identifica: true, ...SO_EXPORT, observacao: `Dado que identifica pessoa (o contato). ${FORA_ARQ}` }),
  D('END_FONTE', 'p. 3, campo 37', 'Endereço do contato', 'texto', { identifica: true, ...SO_EXPORT, observacao: `Dado que identifica pessoa (texto livre com o endereço do contato). ${FORA_ARQ}` }),
];
col.DT_INICIO_ = D('DT_INICIO_', 'p. 3, campo 38', 'Data do início do exantema (manchas vermelhas no corpo)', 'data');
col.DT_FEBRE = D('DT_FEBRE', 'p. 3, campo 39', 'Data do início da febre', 'data');
for (const [n, r] of [['ID_TOSSE', 'tosse'], ['ID_CORIZA', 'coriza (nariz escorrendo)'], ['ID_CONJUNT', 'conjuntivite (olhos avermelhados)'], ['ID_ARTRALG', 'artralgia/artrite (dores nas juntas)'],
  ['ID_GANGLIO', 'presença de gânglios retroauriculares/occipitais (caroços atrás da orelha/pescoço)'], ['ID_RETRO', 'dor retro-ocular (dor acima/atrás dos olhos)']]) {
  col[n] = L(n, 'p. 3, campo 40', `Outros sinais e sintomas: ${r}`, 'sn9', 40, '1, 2 e 9', n === 'ID_RETRO'
    ? 'Rótulo da ficha e do TabWin ("Dor Retro-Ocular"); a descrição do DICEXAN diz "dor retro auricular", mas o nome do campo diz "dor acima dos olhos".' : 'Rótulo da ficha.');
}
col.ID_HOSPIT = L('ID_HOSPIT', 'p. 4, campo 41', 'Ocorreu hospitalização', 'sn9', 41, '1, 2 e 9');
col.DT_INTERNA = D('DT_INTERNA', 'p. 4, campo 42', 'Data da internação', 'data');
col.UF_H = D('UF_H', 'p. 4, campo 43', 'UF do hospital', 'uf', { observacao: 'O DICEXAN fala em sigla, mas o arquivo traz o código numérico da UF (IBGE); o nome da UF vem da tabela do IBGE.' });
col.NM_MUN_HOS = D('NM_MUN_HOS', 'p. 4, campo 44', 'Município do hospital', 'municipio', { observacao: 'Apesar do nome (NM_), a coluna guarda o código IBGE do município, como o DICEXAN descreve (co_municipio_hospital) e como o TabWin a usa (UF tirada do código). Sai o nome do município.' });
const hospUn = D('NM_HOSPITA', 'p. 4, campo 45', 'Hospital (CNES)', 'tabela', { tabela: 'cnes', ...SO_EXPORT, observacao: `Sai o nome do estabelecimento pelo CNES. ${FORA_ARQ}` });
col.DT_COL_1 = D('DT_COL_1', 'p. 4, campo 46', 'Exame sorológico: data da coleta da 1ª amostra (S1)', 'data');
col.DT_COL_2 = D('DT_COL_2', 'p. 4, campo 47', 'Exame sorológico: data da coleta da 2ª amostra (S2)', 'data');
const SORO = [
  ['ID_S1_IGM', 'sarampo IgM S1', 'p. 4'], ['ID_S1_IGG', 'sarampo IgG S1', 'p. 5'], ['ID_S1_IGM_', 'rubéola IgM S1', 'p. 5'], ['ID_S1_IGG_', 'rubéola IgG S1', 'p. 5'], ['ID_S1_IG_1', 'outras exantemáticas IgM S1', 'p. 5'], ['ID_S1_IG_2', 'outras exantemáticas IgG S1', 'p. 5'],
  ['ID_S2_IGM', 'sarampo IgM S2', 'p. 5-6'], ['ID_S2_IGG', 'sarampo IgG S2', 'p. 6'], ['ID_S2_IGM_', 'rubéola IgM S2', 'p. 6'], ['ID_S2_IGG_', 'rubéola IgG S2', 'p. 6'], ['ID_S2_IG_1', 'outras exantemáticas IgM S2', 'p. 6'], ['ID_S2_IG_2', 'outras exantemáticas IgG S2', 'p. 6'],
  ['ID_RE_IGM', 'sarampo IgM re-teste', 'p. 6'], ['ID_RE_IGG', 'sarampo IgG re-teste', 'p. 7'], ['ID_RE_IGM_', 'rubéola IgM re-teste', 'p. 7'], ['ID_RE_IGG_', 'rubéola IgG re-teste', 'p. 7'], ['ID_RE_IG_1', 'outras exantemáticas IgM re-teste', 'p. 7'], ['ID_RE_IG_2', 'outras exantemáticas IgG re-teste', 'p. 7'],
];
for (const [n, r, p] of SORO) col[n] = L(n, `${p}, campo 48`, `Resultado do exame: ${r}`, 'resultado', 48, '1 a 4',
  'Qual coluna é de qual exame segue a ordem do DICEXAN e os rótulos do ExantNET.def do TabWin (por exemplo, ID_S1_IGM_ = "IgM S1 RUBEOLA" e ID_S1_IG_1 = "IgM S1 OUTRA EXANT").');
col.TPEXANTE = C('TPEXANTE', 'p. 7, campo 48', 'Outras exantemáticas: qual', [['1', 'Dengue'], ['2', 'Parvovírus B19'], ['3', 'Herpes vírus 6'], ['4', 'Outras']], 48, '1 a 4', 'Identificação da outra exantemática pesquisada na sorologia. Rótulos da ficha.');
for (const [n, r] of [['ID_SANGUE', 'sangue total'], ['ID_SECRECA', 'secreção nasofaríngea'], ['ID_URINA', 'urina'], ['ID_LIQUOR', 'líquor']]) {
  col[n] = L(n, 'p. 8, campo 49', `Isolamento viral: amostra clínica coletada – ${r}`, 'sn9', 49, '1, 2 e 9');
}
col.ID_ETIOLOG = C('ID_ETIOLOG', 'p. 8, campo 50', 'Etiologia viral',
  [['1', 'Vírus Sarampo Selvagem ou Não detectado (códigos 1 e 10 ficam iguais no arquivo)'], ['2', 'Vírus Sarampo Vacinal'], ['3', 'Vírus Rubéola Selvagem'], ['4', 'Vírus Rubéola Vacinal'], ['5', 'Dengue'], ['6', 'Herpes Vírus Tipo 6'], ['7', 'Parvovírus B19'], ['8', 'Enterovírus'], ['9', 'Outras']], 50, '1 a 10',
  'O DICEXAN e a ficha listam 1 a 10 (10 = Não detectado), mas a coluna do arquivo tem 1 caractere: o 10 fica gravado como "1". Dos 3.585 registros com "1", 3.565 são casos descartados, o que indica que quase todos são "Não detectado". Rótulo combinado até a decisão do Rubens (pendência).');
col.ETIOL_OUTR = D('ETIOL_OUTR', 'p. 9, campo 50', 'Etiologia viral: outras (especificar)', 'texto', { observacao: 'Texto livre; fica como veio.' });
col.CS_VACINAL = C('CS_VACINAL', 'p. 9, campo 51', 'Realizou bloqueio vacinal', [['1', 'Sim'], ['2', 'Não'], ['3', 'Não, todos vacinados'], ['4', 'Não, sem história de contato'], ['9', 'Ignorado']], 51, '1 a 4 e 9');
for (const [n, r] of [['MENOR_5ANO', 'menores de 5 anos'], ['DE5A14ANOS', 'de 5 a 14 anos'], ['DE15A39ANO', 'de 15 a 39 anos']]) {
  col[n] = D(n, 'p. 9, campo 52', `Bloqueio vacinal: pessoas vacinadas ${r}`, 'numero', { observacao: 'Número de pessoas vacinadas na faixa etária; fica como veio.' });
}
col.INT_TEMPO = C('INT_TEMPO', 'p. 9, campo 53', 'Intervalo de tempo do bloqueio vacinal', [['1', 'Em até 72 horas'], ['2', 'Após 72 horas'], ['9', 'Ignorado']], 53, '1, 2 e 9',
  'Intervalo entre a data da notificação e a data do bloqueio vacinal, como descreve o DICEXAN.');
col.CLASSI_FIN = C('CLASSI_FIN', 'p. 9, campo 54', 'Classificação final', [['1', 'Sarampo'], ['2', 'Rubéola'], ['3', 'Descartado']], 54, '1, 2 e 3',
  'O DICEXAN e a ficha só listam 1, 2 e 3. O código 8 aparece em 127 registros e sai como "Inconsistência/Não Preenchido", como na leptospirose e na febre maculosa (o ClasExanNET.cnv do TabWin o chama de Inconclusivo).');
col.CRITERIO = C('CRITERIO', 'p. 10, campo 55', 'Critério de confirmação ou descarte', [['1', 'Laboratorial'], ['2', 'Clínico-epidemiológico'], ['3', 'Clínico'], ['4', 'Data da última dose da vacina']], 55, '1 a 4',
  'Rótulos da ficha. O DICEXAN chama o código 2 de "Vínculo epidemiológico".');
col.CS_DESCART = C('CS_DESCART', 'p. 10, campo 56', 'Classificação final do caso descartado',
  [['1', 'Dengue'], ['2', 'Escarlatina'], ['3', 'Exantema súbito (Herpes vírus tipo 6)'], ['4', 'Eritema infeccioso (Parvovírus B19)'], ['5', 'Enterovirose'], ['6', 'Evento temporal relacionado à vacina'], ['7', 'IgM associado temporalmente à vacina'], ['8', 'Sem soroconversão dos anticorpos IgG'], ['9', 'Ignorado']], 56, '1 a 9',
  'Rótulos da ficha e do DICEXAN.');
col.TPAUTOCTO = { ...copia('TPAUTOCTO'), fonte: 'DICEXAN', local: 'p. 10, campo 57', fora_do_campo: fora(57, '1, 2 e 3'), observacao: `Rótulos do DICEXAN. ${REGRA}` };
col.COUFINF = D('COUFINF', 'p. 11, campo 58', 'UF provável de infecção', 'uf', { observacao: 'No arquivo vem o código numérico da UF (IBGE); o nome da UF vem da tabela do IBGE.' });
col.COPAISINF = { ...copia('COPAISINF'), fonte: 'DICEXAN', local: 'p. 12, campo 59', observacao: 'Sem tabela compatível: o código fica como veio (pendência), como na leptospirose. Vem "0" em 9.262 registros (97%).' };
col.COMUNINF = { ...copia('COMUNINF'), fonte: 'DICEXAN', local: 'p. 12, campo 60' };
const infExtra = ['CODISINF', 'CO_BAINFC', 'NOBAIINF'].map((n) => ({ ...copia(n), fonte: 'DICEXAN', local: n === 'CODISINF' ? 'p. 12, campo 61' : 'p. 13, campo 62', ...SO_EXPORT, observacao: FORA_ARQ }));
col.EVOLUCAO = C('EVOLUCAO', 'p. 13, campo 63', 'Evolução do caso', [['1', 'Cura'], ['2', 'Óbito por doenças exantemáticas'], ['3', 'Óbito por outras causas'], ['9', 'Ignorado']], 63, '1, 2, 3 e 9', 'Rótulos da ficha.');
col.DT_OBITO = D('DT_OBITO', 'p. 13, campo 64', 'Data do óbito', 'data');
col.DT_ENCERRA = D('DT_ENCERRA', 'p. 14, campo 65', 'Data do encerramento', 'data');
for (const i of [1, 2, 3]) {
  col[`DT_DESC${i}`] = D(`DT_DESC${i}`, 'p. 14, informações complementares', `Deslocamento ${i}: data`, 'data');
  col[`CO_UF_DES${i}`] = D(`CO_UF_DES${i}`, 'p. 14, informações complementares', `Deslocamento ${i}: UF`, 'uf', { observacao: 'Código numérico da UF (IBGE); sai o nome da UF.' });
  col[`MUN_DES${i}`] = D(`MUN_DES${i}`, 'p. 15, informações complementares', `Deslocamento ${i}: município`, 'municipio');
  col[`PA_DES${i}`] = D(`PA_DES${i}`, 'p. 15, informações complementares', `Deslocamento ${i}: país (código)`, 'codigo', { observacao: 'Sem tabela de países compatível: fica como veio (pendência). O arquivo traz "BRAS" em 224 registros, nas três colunas.' });
  col[`DS_TRANS${i}`] = D(`DS_TRANS${i}`, 'p. 16, informações complementares', `Deslocamento ${i}: meio de transporte`, 'texto', { observacao: 'Texto livre; fica como veio.' });
}
const obs = D('DS_OBS', 'p. 16', 'Observações adicionais', 'texto', { identifica: true, ...SO_EXPORT, observacao: `Texto livre; pode conter dados que identificam pessoas, por isso é tratado como dado de identificação (como na dengue). ${FORA_ARQ}` });

const ORDEM = ('TP_NOT ID_AGRAVO CS_SUSPEIT DT_NOTIFIC SEM_NOT NU_ANO SG_UF_NOT ID_MUNICIP ID_REGIONA ID_UNIDADE DT_SIN_PRI SEM_PRI ANO_NASC NU_IDADE_N CS_SEXO CS_GESTANT CS_RACA CS_ESCOL_N SG_UF ID_MN_RESI ID_RG_RESI ID_PAIS NDUPLIC_N DT_DIGITA DT_TRANSUS DT_TRANSDM DT_TRANSSM DT_TRANSRM DT_TRANSRS DT_TRANSSE CS_FLXRET FLXRECEBI MIGRADO_W '
  + 'DT_INVEST ID_OCUPA_N CS_VACINA DT_DOSE_N CS_FONTE DT_INICIO_ DT_FEBRE ID_TOSSE ID_CORIZA ID_CONJUNT ID_ARTRALG ID_GANGLIO ID_RETRO ID_HOSPIT DT_INTERNA UF_H NM_MUN_HOS DT_COL_1 DT_COL_2 '
  + 'ID_S1_IGM ID_S1_IGG ID_S1_IGM_ ID_S1_IGG_ ID_S1_IG_1 ID_S1_IG_2 ID_S2_IGM ID_S2_IGG ID_S2_IGM_ ID_S2_IGG_ ID_S2_IG_1 ID_S2_IG_2 ID_RE_IGM ID_RE_IGG ID_RE_IGM_ ID_RE_IGG_ ID_RE_IG_1 ID_RE_IG_2 TPEXANTE ID_SANGUE ID_URINA ID_SECRECA ID_LIQUOR ID_ETIOLOG ETIOL_OUTR '
  + 'CS_VACINAL MENOR_5ANO DE5A14ANOS DE15A39ANO INT_TEMPO CLASSI_FIN CRITERIO CS_DESCART TPAUTOCTO COUFINF COPAISINF COMUNINF EVOLUCAO DT_OBITO DT_ENCERRA '
  + 'DT_DESC1 DT_DESC2 DT_DESC3 CO_UF_DES1 CO_UF_DES2 CO_UF_DES3 MUN_DES1 MUN_DES2 MUN_DES3 PA_DES1 PA_DES2 PA_DES3 DS_TRANS1 DS_TRANS2 DS_TRANS3').split(' ');
const colunas = [];
for (const n of ORDEM) {
  if (!col[n]) throw new Error(n);
  colunas.push(col[n]);
  if (n === 'CS_FONTE') colunas.push(...contato);
  if (n === 'NM_MUN_HOS') colunas.push(hospUn);
  if (n === 'COMUNINF') colunas.push(...infExtra);
}
colunas.push(obs);
for (const k of Object.keys(col)) if (!ORDEM.includes(k)) throw new Error('fora da ordem: ' + k);

const pendencias = [
  { coluna: 'Fontes', descricao: 'Fonte principal: o DICEXAN (dicionário de doenças exantemáticas, revisado em março/2012, do pacote Docs_TAB_SINAN). A ficha é de 2006. O ExantNET.def do TabWin confirma as colunas e os códigos. Os campos da notificação, internos e de autoctonia foram copiados da leptospirose, já conferida. Confirmar.' },
  { coluna: 'ID_AGRAVO', descricao: 'Rótulo do código B09 pela tabela da CID-10 do TabWin ("Infecção viral não especificada caracterizada por lesões da pele e membranas mucosas"), pela regra da meningite. A ficha chama o agravo de "Doenças exantemáticas". Confirmar qual rótulo usar.' },
  { coluna: 'ID_ETIOLOG', descricao: 'A coluna tem 1 caractere e o código 10 (Não detectado) fica gravado como "1", igual a "Vírus Sarampo Selvagem". Dos 3.585 registros com "1", 3.565 são casos descartados. Saiu o rótulo combinado "Vírus Sarampo Selvagem ou Não detectado (códigos 1 e 10 ficam iguais no arquivo)". Decidir: manter o combinado ou outro rótulo.' },
  { coluna: 'CLASSI_FIN', descricao: 'O código 8 aparece em 127 registros; o DICEXAN e a ficha só listam 1, 2 e 3. Sai como "Inconsistência/Não Preenchido", como na leptospirose e na febre maculosa (o TabWin o chama de Inconclusivo). Confirmar.' },
  { coluna: 'CRITERIO', descricao: 'Código 2: a ficha diz "Clínico-epidemiológico" e o DICEXAN, "Vínculo epidemiológico". Entrou o rótulo da ficha. Confirmar.' },
  { coluna: 'ID_RETRO', descricao: 'A ficha e o TabWin dizem "Dor retro-ocular"; a descrição do DICEXAN diz "dor retro auricular". Entrou o rótulo da ficha. Confirmar.' },
  { coluna: 'NM_MUN_HOS', descricao: 'Apesar do nome, a coluna traz o código IBGE do município do hospital (o DICEXAN descreve o campo 44 como código, e o TabWin tira a UF dele). Sai o nome do município. Confirmar.' },
  { coluna: 'PA_DES1 a PA_DES3', descricao: 'País do deslocamento: o arquivo traz "BRAS" (224 registros), sem tabela compatível. Fica como veio. Confirmar.' },
  { coluna: 'Campos do DICEXAN fora do arquivo', descricao: 'Entraram, pela regra do Rubens: nome e endereço do contato (36 e 37, dados de identificação), hospital (45), distrito e bairro prováveis de infecção (61 e 62) e observações. Só aparecem em exportações do Sinan.' },
  { coluna: 'Arquivos', descricao: 'Vieram 2022, 2023 e 2024 (4.101, 2.517 e 2.956 notificações), todos com o código B09.' },
];

const dic = {
  formato: lept.formato,
  agravo: { nome: 'Doenças exantemáticas (sarampo e rubéola)', codigos: ['B09', 'B 09', 'B 0 9'], coluna: 'ID_AGRAVO' },
  versao: 'Dados públicos do DATASUS (arquivos EXANBRxx.dbc), Sinan NET 5.0',
  conferencia: { conferido: false, por: '', data: '', registro: '' },
  convencoes: lept.convencoes, fontes, tabelas: lept.tabelas, listas, colunas, derivadas: structuredClone(lept.derivadas), pendencias,
};
const usadas = new Set([...colunas.flatMap((x) => [x.fonte, ...(x.categorias || []).map((k) => k.fonte)]), ...Object.values(listas).flat().map((k) => k.fonte), ...Object.values(lept.tabelas).map((t) => t.fonte)].filter(Boolean));
for (const f of usadas) if (!fontes[f]) throw new Error('fonte ' + f);
for (const k of Object.keys(fontes)) if (!usadas.has(k) && !['FICHAEXAN', 'INSTEXAN', 'TABEXAN'].includes(k)) delete fontes[k];
writeFileSync(`${raiz}dicionarios/exantematicas.json`, JSON.stringify(dic, null, 2) + '\n');
console.log(`exantematicas.json: ${colunas.length} colunas, ${dic.derivadas.length} extras, ${pendencias.length} pendências; fontes: ${Object.keys(fontes).join(' ')}`);

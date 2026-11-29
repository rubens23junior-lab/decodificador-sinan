// Saída para o Stata (.dta, formato 118, aberto pelo Stata 14 ou mais novo,
// pelo R com o pacote haven e pelo Python com pandas.read_stata).
//
// - Categorias viram números com rótulos de valor (código e rótulo, como o
//   Stata trabalha). Quando o código do dicionário é um número inteiro, ele é
//   usado como valor (por exemplo, raça/cor 4 = "Parda"); senão, os valores são
//   numerados em ordem.
// - Datas viram datas do Stata (%td); idade_anos vira número.
// - Texto vira texto (até 2.045 bytes por célula, o limite do tipo strN).

import { NA_INT, criarEscritorDeBytes, cortarUtf8 } from './tipada.js';

const STATA_FALTANTE_LONG = 2147483621; // "." para long
const DIAS_1960_1970 = 3653; // a data 0 do Stata é 01/01/1960
const MAX_STR = 2045;
const MAX_ROTULOS = 65536; // limite de rótulos por conjunto no Stata
const TIPO_DOUBLE = 65526;
const TIPO_LONG = 65528;
const VAZIO = new Uint8Array(0);
const ZEROS = new Uint8Array(2045);
const MESES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Valores inteiros para os níveis de uma categoria (o código do dicionário, quando possível). */
export function valoresDosNiveis(niveis, categorias) {
  const codigoDoRotulo = new Map();
  for (const cat of categorias ?? []) {
    const inteiro = cat.codigos.find((c) => /^-?\d{1,9}$/.test(c));
    if (inteiro !== undefined && !codigoDoRotulo.has(cat.rotulo)) codigoDoRotulo.set(cat.rotulo, Number(inteiro));
  }
  const usados = new Set();
  const valores = new Array(niveis.length);
  // Primeiro os códigos do dicionário; depois, valores que já são inteiros; o resto em sequência.
  niveis.forEach((nivel, i) => {
    const v = codigoDoRotulo.get(nivel);
    if (v !== undefined && !usados.has(v) && v >= -2147483647 && v <= 2147483620) { valores[i] = v; usados.add(v); }
  });
  niveis.forEach((nivel, i) => {
    if (valores[i] !== undefined) return;
    if (/^\d{1,9}$/.test(nivel) && !usados.has(Number(nivel))) { valores[i] = Number(nivel); usados.add(valores[i]); }
  });
  let proximo = 1;
  niveis.forEach((_, i) => {
    if (valores[i] !== undefined) return;
    while (usados.has(proximo)) proximo++;
    valores[i] = proximo;
    usados.add(proximo);
  });
  return valores;
}

function carimbo(agora) {
  const d = String(agora.getDate()).padStart(2, '0');
  const h = String(agora.getHours()).padStart(2, '0');
  const m = String(agora.getMinutes()).padStart(2, '0');
  return `${d} ${MESES[agora.getMonth()]} ${agora.getFullYear()} ${h}:${m}`;
}

/**
 * Grava o .dta.
 * @param {{linhas: number, colunas: object[]}} tabela saída de criarColetor().concluir()
 * @param {(pedaco: Uint8Array) => void} aoSaida
 * @param {{titulo?: string, agora?: Date}} [opcoes]
 * @returns {{textosCortados: number}}
 */
export function gravarDta(tabela, aoSaida, { titulo = '', agora = new Date() } = {}) {
  const codificador = new TextEncoder();
  const { linhas: N } = tabela;
  let textosCortados = 0;

  // Plano de cada variável: tipo do Stata, largura, formato e rótulos de valor.
  const vars = tabela.colunas.map((c) => {
    if (c.tipo === 'data') return { c, tipo: TIPO_LONG, largura: 4, formato: '%td' };
    if (c.tipo === 'numero') return { c, tipo: TIPO_DOUBLE, largura: 8, formato: '%10.0g' };
    if (c.tipo === 'categoria' && c.niveis.length > 0 && c.niveis.length <= MAX_ROTULOS) {
      return { c, tipo: TIPO_LONG, largura: 4, formato: '%10.0g', valores: valoresDosNiveis(c.niveis, c.categorias) };
    }
    // Texto (e categoria com rótulos demais): strN com a largura do maior valor.
    const bytes = c.niveis.map((v) => {
      const b = codificador.encode(v);
      if (b.length > MAX_STR) textosCortados++;
      return cortarUtf8(b, MAX_STR);
    });
    const largura = Math.max(1, ...bytes.map((b) => b.length));
    return { c, tipo: largura, largura, formato: `%${Math.min(largura, 40)}s`, bytes };
  });
  const K = vars.length;
  const larguraLinha = vars.reduce((s, v) => s + v.largura, 0);

  // Rótulos de valor (montados antes, para saber os tamanhos do mapa do arquivo).
  const tabelasDeRotulos = vars.filter((v) => v.valores).map((v) => {
    const textos = v.c.niveis.map((t) => cortarUtf8(codificador.encode(t), 32000));
    const ordem = v.valores.map((_, i) => i).sort((a, b) => v.valores[a] - v.valores[b]);
    let txtlen = 0;
    const off = [];
    for (const i of ordem) { off.push(txtlen); txtlen += textos[i].length + 1; }
    const tamanho = 8 + 8 * ordem.length + txtlen;
    return { nome: v.c.nome, ordem, textos, valores: v.valores, off, txtlen, tamanho };
  });

  const e = criarEscritorDeBytes(aoSaida);
  const tag = (t) => e.texto(t);
  const mapa = new Array(14).fill(0);

  tag('<stata_dta>');
  tag('<header>');
  tag('<release>118</release>');
  tag('<byteorder>LSF</byteorder>');
  tag('<K>'); e.u16(K); tag('</K>');
  tag('<N>'); e.u64(N); tag('</N>');
  const tituloBytes = cortarUtf8(codificador.encode(titulo), 80);
  tag('<label>'); e.u16(tituloBytes.length); e.bytes(tituloBytes); tag('</label>');
  const ts = carimbo(agora);
  tag('<timestamp>'); e.u8(ts.length); tag(ts); tag('</timestamp>');
  tag('</header>');

  // O mapa guarda a posição de cada seção; como tudo é calculável, ele é gravado já certo.
  const posMapa = e.posicao;
  const tamanhoMapa = '<map>'.length + 14 * 8 + '</map>'.length;
  let p = posMapa + tamanhoMapa;
  const secoes = [];
  const secao = (abre, conteudo, fecha) => { secoes.push(p); p += abre.length + conteudo + fecha.length; };
  secao('<variable_types>', 2 * K, '</variable_types>');
  secao('<varnames>', 129 * K, '</varnames>');
  secao('<sortlist>', 2 * (K + 1), '</sortlist>');
  secao('<formats>', 57 * K, '</formats>');
  secao('<value_label_names>', 129 * K, '</value_label_names>');
  secao('<variable_labels>', 321 * K, '</variable_labels>');
  secao('<characteristics>', 0, '</characteristics>');
  secao('<data>', larguraLinha * N, '</data>');
  secao('<strls>', 0, '</strls>');
  const rotulos = tabelasDeRotulos.reduce((s, t) => s + '<lbl>'.length + 4 + 129 + 3 + t.tamanho + '</lbl>'.length, 0);
  secao('<value_labels>', rotulos, '</value_labels>');
  const fimStata = p;
  const fimArquivo = p + '</stata_dta>'.length;
  mapa[0] = 0;
  mapa[1] = posMapa;
  for (let i = 0; i < secoes.length; i++) mapa[2 + i] = secoes[i];
  mapa[12] = fimStata;
  mapa[13] = fimArquivo;

  tag('<map>'); for (const m of mapa) e.u64(m); tag('</map>');
  tag('<variable_types>'); for (const v of vars) e.u16(v.tipo); tag('</variable_types>');
  tag('<varnames>'); for (const v of vars) e.fixo(v.c.nome, 129); tag('</varnames>');
  tag('<sortlist>'); for (let i = 0; i <= K; i++) e.u16(0); tag('</sortlist>');
  tag('<formats>'); for (const v of vars) e.fixo(v.formato, 57); tag('</formats>');
  tag('<value_label_names>'); for (const v of vars) e.fixo(v.valores ? v.c.nome : '', 129); tag('</value_label_names>');
  tag('<variable_labels>'); for (const v of vars) e.fixo(cortarTexto(v.c.rotulo, 80), 321); tag('</variable_labels>');
  tag('<characteristics>'); tag('</characteristics>');

  tag('<data>');
  for (let r = 0; r < N; r++) {
    for (const v of vars) {
      const x = v.c.dados[r];
      if (v.tipo === TIPO_LONG && v.c.tipo === 'data') {
        e.i32(x === NA_INT ? STATA_FALTANTE_LONG : x + DIAS_1960_1970);
      } else if (v.tipo === TIPO_DOUBLE) {
        if (Number.isNaN(x)) e.bits64(0x7fe00000, 0); else e.f64(x);
      } else if (v.tipo === TIPO_LONG) {
        e.i32(x === 0 ? STATA_FALTANTE_LONG : v.valores[x - 1]); // categorias: número de ordem + 1 (0 = vazio)
      } else {
        const b = x === 0 ? VAZIO : v.bytes[x - 1];
        e.bytes(b);
        if (b.length < v.largura) e.bytes(ZEROS.subarray(0, v.largura - b.length));
      }
    }
  }
  tag('</data>');
  tag('<strls>'); tag('</strls>');

  tag('<value_labels>');
  for (const t of tabelasDeRotulos) {
    tag('<lbl>');
    e.i32(t.tamanho);
    e.fixo(t.nome, 129);
    e.bytes(new Uint8Array(3));
    e.i32(t.ordem.length);
    e.i32(t.txtlen);
    for (const o of t.off) e.i32(o);
    for (const i of t.ordem) e.i32(t.valores[i]);
    for (const i of t.ordem) { e.bytes(t.textos[i]); e.u8(0); }
    tag('</lbl>');
  }
  tag('</value_labels>');
  tag('</stata_dta>');
  const total = e.concluir();
  if (total !== fimArquivo) throw new Error(`Erro interno ao gravar o arquivo do Stata (tamanho ${total}, esperado ${fimArquivo}).`);
  return { textosCortados };
}

function cortarTexto(s, maxBytes) {
  return new TextDecoder().decode(cortarUtf8(new TextEncoder().encode(String(s ?? '')), maxBytes));
}

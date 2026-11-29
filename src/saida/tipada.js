// Saídas com tipos (Parquet, Stata e RDS): cada coluna sai com o tipo certo,
// em vez de tudo como texto. Categorias (códigos traduzidos) viram fator no R
// e rótulos de valor no Stata; datas viram datas; idade_anos vira número;
// o resto fica como texto, sem perder nada do que veio no arquivo.
//
// Este módulo junta os valores decodificados de forma compacta (cada coluna
// guarda os valores diferentes uma vez só e, por linha, só o número de ordem),
// para o Stata e o RDS, que precisam do arquivo inteiro antes de gravar.

const EPOCA_EXCEL_EM_DIAS_UNIX = 25569; // 30/12/1899 → 01/01/1970
export const NA_INT = -2147483648;

/** Converte o valor de uma célula de data (número de série do Excel) em dias desde 01/01/1970. */
export function diasDesde1970(v) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.round(v) - EPOCA_EXCEL_EM_DIAS_UNIX : null;
}

/** Converte o valor de uma célula numérica (ou null). */
export function numeroOuNulo(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  return null;
}

/** Nome de coluna seguro para R, Python e Stata: minúsculas, letras, algarismos e "_", até 32 caracteres, sem repetir. */
export function nomesSeguros(nomes) {
  const usados = new Set();
  return nomes.map((n) => {
    let s = String(n).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+/, '');
    if (!s) s = 'coluna';
    if (/^[0-9]/.test(s)) s = `v_${s}`;
    s = s.slice(0, 32);
    let final = s;
    for (let i = 2; usados.has(final); i++) final = `${s.slice(0, 32 - String(i).length - 1)}_${i}`;
    usados.add(final);
    return final;
  });
}

function crescer(arr, tamanho) {
  if (tamanho <= arr.length) return arr;
  const novo = new arr.constructor(Math.max(tamanho, arr.length * 2));
  novo.set(arr);
  return novo;
}

/**
 * Junta as linhas decodificadas, por coluna.
 * @param {{cabecalho: string, rotulo?: string, dado?: string, niveis?: string[], codigos?: {codigos: string[], rotulo: string}[]}[]} colunas
 */
export function criarColetor(colunas) {
  const nomes = nomesSeguros(colunas.map((c) => c.cabecalho));
  const cols = colunas.map((c, k) => {
    const tipo = c.dado ?? 'texto';
    const base = { nome: nomes[k], rotulo: c.rotulo ?? c.cabecalho, tipo, niveisDoDicionario: c.niveis ?? [], categorias: c.codigos ?? [] };
    if (tipo === 'data') return { ...base, dados: new Int32Array(1024) };
    if (tipo === 'numero') return { ...base, dados: new Float64Array(1024) };
    // Categorias e textos: guarda, por linha, o número de ordem do valor mais 1
    // (0 = vazio), num vetor de 1 byte que passa a 2 e a 4 bytes só se for preciso.
    return { ...base, mapa: new Map(), valores: [], dados: new Uint8Array(1024) };
  });
  let n = 0;
  let datasInvalidas = 0;

  return {
    nomes,
    /** @param {(string|number|null)[]} valores */
    linha(valores) {
      for (let k = 0; k < cols.length; k++) {
        const c = cols[k];
        c.dados = crescer(c.dados, n + 1);
        const v = valores[k];
        if (c.tipo === 'data') {
          const d = diasDesde1970(v);
          if (d === null && v !== null && v !== undefined && v !== '') datasInvalidas++;
          c.dados[n] = d === null ? NA_INT : d;
        } else if (c.tipo === 'numero') {
          const x = numeroOuNulo(v);
          c.dados[n] = x === null ? NaN : x;
        } else if (v === null || v === undefined || v === '') {
          c.dados[n] = 0;
        } else {
          const s = String(v);
          let i = c.mapa.get(s);
          if (i === undefined) {
            i = c.valores.length;
            c.valores.push(s);
            c.mapa.set(s, i);
            if (i + 1 > 255 && c.dados instanceof Uint8Array) c.dados = Uint16Array.from(c.dados);
            if (i + 1 > 65535 && c.dados instanceof Uint16Array) c.dados = Uint32Array.from(c.dados);
          }
          c.dados[n] = i + 1;
        }
      }
      n++;
    },
    /**
     * Fecha a coleta. Nas categorias, os níveis seguem a ordem do dicionário
     * (todos, mesmo os que não aparecem); os valores fora dele vêm depois, em ordem alfabética.
     * Em categorias e textos, "dados" guarda o número de ordem em "niveis" mais 1 (0 = vazio).
     * @returns {{linhas: number, datasInvalidas: number, colunas: object[]}}
     */
    concluir() {
      const saida = cols.map((c) => {
        const dados = c.dados.subarray(0, n);
        if (c.tipo === 'data' || c.tipo === 'numero') return { nome: c.nome, rotulo: c.rotulo, tipo: c.tipo, dados };
        let ordem;
        if (c.tipo === 'categoria') {
          const extras = c.valores.filter((v) => !c.niveisDoDicionario.includes(v)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
          ordem = [...c.niveisDoDicionario, ...extras];
        } else {
          ordem = c.valores;
        }
        const nova = new Map(ordem.map((v, i) => [v, i]));
        const troca = c.valores.map((v) => nova.get(v));
        for (let i = 0; i < n; i++) if (dados[i] !== 0) dados[i] = troca[dados[i] - 1] + 1;
        return { nome: c.nome, rotulo: c.rotulo, tipo: c.tipo, niveis: ordem, categorias: c.categorias, dados };
      });
      return { linhas: n, datasInvalidas, colunas: saida };
    },
  };
}

/** Escritor de bytes em pedaços: entrega ao destino a cada ~1 MB. "posicao" conta todos os bytes gravados. */
export function criarEscritorDeBytes(aoSaida, { bigEndian = false } = {}) {
  let buf = new Uint8Array(1 << 20);
  let vista = new DataView(buf.buffer);
  let i = 0;
  let saiu = 0;
  const le = !bigEndian;
  const codificador = new TextEncoder();
  function despejar() {
    if (i > 0) aoSaida(buf.slice(0, i));
    saiu += i;
    i = 0;
  }
  function garantir(t) {
    if (i + t <= buf.length) return;
    despejar();
    if (t > buf.length) {
      buf = new Uint8Array(t);
      vista = new DataView(buf.buffer);
    }
  }
  const e = {
    get posicao() { return saiu + i; },
    bytes(b) { garantir(b.length); buf.set(b, i); i += b.length; return e; },
    u8(v) { garantir(1); vista.setUint8(i, v); i += 1; return e; },
    i16(v) { garantir(2); vista.setInt16(i, v, le); i += 2; return e; },
    u16(v) { garantir(2); vista.setUint16(i, v, le); i += 2; return e; },
    i32(v) { garantir(4); vista.setInt32(i, v, le); i += 4; return e; },
    u32(v) { garantir(4); vista.setUint32(i, v, le); i += 4; return e; },
    u64(v) { garantir(8); vista.setBigUint64(i, BigInt(v), le); i += 8; return e; },
    f64(v) { garantir(8); vista.setFloat64(i, v, le); i += 8; return e; },
    /** Grava os 8 bytes de um double com bits fixos (por exemplo, o NA do R ou o "." do Stata). */
    bits64(alto, baixo) {
      garantir(8);
      if (le) { vista.setUint32(i, baixo, true); vista.setUint32(i + 4, alto, true); } else { vista.setUint32(i, alto, false); vista.setUint32(i + 4, baixo, false); }
      i += 8;
      return e;
    },
    texto(s) { return e.bytes(codificador.encode(s)); },
    /** Texto em campo de tamanho fixo, completado com zeros (corta se passar, deixando ao menos um zero no fim). */
    fixo(s, tamanho) {
      const b = cortarUtf8(codificador.encode(s), tamanho - 1);
      garantir(tamanho);
      buf.fill(0, i, i + tamanho);
      buf.set(b, i);
      i += tamanho;
      return e;
    },
    /** Entrega o que falta e devolve o total de bytes. */
    concluir() {
      despejar();
      return saiu;
    },
  };
  return e;
}

/** Corta bytes UTF-8 em no máximo "max" bytes, sem partir um caractere. */
export function cortarUtf8(b, max) {
  if (b.length <= max) return b;
  let fim = max;
  while (fim > 0 && (b[fim] & 0xc0) === 0x80) fim--;
  return b.subarray(0, fim);
}

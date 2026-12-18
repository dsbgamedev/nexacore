const ctxPath = document.body.dataset.appContextPath || "";
const API_RESUMO = `${ctxPath}/api/resumo-recebimento`;
const AJAX_HEADERS = { "X-Requested-With": "XMLHttpRequest" };

let tipoSelecionado = "";
let tipoRotuloSelecionado = "";
let direcaoSelecionada = "";
let periodoEditadoManualmente = false;

const formatarMoeda = (valor) =>
    Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatarNotas = (qtd) => {
    const n = Number(qtd || 0);
    return `${n} ${n === 1 ? "nota" : "notas"}`;
};

const formatarDataBr = (isoDate) => {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || "";
    const [ano, mes, dia] = isoDate.split("-");
    return `${dia}/${mes}/${ano}`;
};

const formatarDataLocalIso = (data) => {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
};

const obterDataHojeIso = () => formatarDataLocalIso(new Date());

const obterPrimeiroDiaMesIso = () => {
    const hoje = new Date();
    return formatarDataLocalIso(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
};

function escapeHtml(texto) {
    return String(texto ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

const MAPA_ORIGEM_PARA_ID_FILIAL = {
    "151": "6",  // CAR
    "161": "7",  // SSA
    "162": "8",  // RIB
    "171": "9",  // RS
    "181": "10", // CAM
    "101": "1",  // TOC
    "111": "2",  // GOI
    "121": "3",  // RIO
    "131": "4",  // ITA
    "141": "5"   // BHZ
};

function encontrarSelectFilial() {
    const seletorDireto = document.querySelector(
        "#selectFilial, #filialAtiva, #seletorFilial, select[name='idFilial'], select[name='idFilialAtiva']"
    );
    if (seletorDireto) return seletorDireto;

    const candidatos = Array.from(document.querySelectorAll("select"));
    for (const sel of candidatos) {
        const idOuNome = `${sel.id || ""} ${sel.name || ""} ${sel.dataset.filial || ""}`.toLowerCase();
        const textoOpcoes = Array.from(sel.options).map((o) => o.textContent || "").join(" ");
        if (idOuNome.includes("filial") || idOuNome.includes("unidade") || textoOpcoes.includes(" - ")) {
            return sel;
        }
    }
    return null;
}

function normalizarIdFilial(valorBruto) {
    if (!valorBruto) return String(document.body.dataset.idFilial || "6").trim();
    const texto = String(valorBruto).trim();
    const codigoMatch = /^(\d+)/.exec(texto);
    const chave = codigoMatch ? codigoMatch[1] : texto;
    return MAPA_ORIGEM_PARA_ID_FILIAL[chave] || chave;
}

function obterFilialAtiva() {
    const sel = encontrarSelectFilial();
    if (sel) {
        const opt = sel.options[sel.selectedIndex];
        const valorDataset = opt?.dataset?.idFilial || opt?.dataset?.filialId || sel.dataset?.idFilial;
        if (valorDataset) return normalizarIdFilial(valorDataset);
        if (sel.value) return normalizarIdFilial(sel.value);
        const textoOpcao = (opt?.textContent || "").trim();
        if (textoOpcao) return normalizarIdFilial(textoOpcao);
    }
    return normalizarIdFilial(document.body.dataset.idFilial || "6");
}

function normalizarIntervaloDatas(dataInicio, dataFim) {
    let ini = dataInicio || obterPrimeiroDiaMesIso();
    let fim = dataFim || obterDataHojeIso();
    if (ini && fim && ini > fim) {
        const tmp = ini;
        ini = fim;
        fim = tmp;
    }
    return { dataInicio: ini, dataFim: fim };
}

function aplicarPeriodoMesAtual(forcar = false) {
    const inputIni = document.getElementById("resumoDataInicio");
    const inputFim = document.getElementById("resumoDataFim");
    const inicioMes = obterPrimeiroDiaMesIso();
    const hoje = obterDataHojeIso();

    if (inputIni && (forcar || !periodoEditadoManualmente || !inputIni.value)) {
        inputIni.value = inicioMes;
    }
    if (inputFim && (forcar || !periodoEditadoManualmente || !inputFim.value)) {
        inputFim.value = hoje;
    }
    if (forcar) {
        periodoEditadoManualmente = false;
    }
}

function atualizarIndicadorFiltro() {
    const badge = document.getElementById("filtroAtivoBadge");
    const btnLimpar = document.getElementById("btnLimparFiltroLinha");
    if (!badge || !btnLimpar) return;

    if (tipoSelecionado || direcaoSelecionada) {
        const partes = [direcaoSelecionada, tipoRotuloSelecionado || tipoSelecionado].filter(Boolean);
        badge.textContent = `Filtro: ${partes.join(" • ")}`;
        badge.classList.remove("d-none");
        btnLimpar.classList.remove("d-none");
    } else {
        badge.textContent = "";
        badge.classList.add("d-none");
        btnLimpar.classList.add("d-none");
    }
}

function renderizarCards(dados) {
    document.getElementById("cardQtdRecebidas").textContent = formatarNotas(dados.qtdRecebidas);
    document.getElementById("cardValorRecebidas").textContent = formatarMoeda(dados.valorRecebidas);

    document.getElementById("cardQtdEmitidas").textContent = formatarNotas(dados.qtdEmitidas);
    document.getElementById("cardValorEmitidas").textContent = formatarMoeda(dados.valorEmitidas);

    document.getElementById("cardQtdGeral").textContent = formatarNotas(dados.qtdGeral);
    document.getElementById("cardValorGeral").textContent = formatarMoeda(dados.valorGeral);

    const dataBr = formatarDataBr(dados.dataDiaria);
    document.getElementById("cardLabelDiario").textContent = dataBr ? `RESUMO DIÁRIO (${dataBr})` : "RESUMO DIÁRIO";
    document.getElementById("cardQtdDia").textContent = formatarNotas(dados.qtdDia);
    document.getElementById("cardValorDia").textContent = formatarMoeda(dados.valorDia);
}

function renderizarResumoTotal(dados) {
    const tbody = document.getElementById("corpoResumoTotal");
    const linhas = Array.isArray(dados.linhasTotal) ? dados.linhasTotal : [];

    const recebidas = linhas.filter((l) => (l.direcao || "").toUpperCase() === "RECEBIDA");
    const emitidas = linhas.filter((l) => (l.direcao || "").toUpperCase() === "EMITIDA");

    if (recebidas.length === 0 && emitidas.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="3" class="text-center py-4 text-muted">Nenhuma movimentação encontrada para o período nesta filial.</td>
            </tr>
        `;
        return;
    }

    const montarLinhasGrupo = (lista) => lista.map((item) => {
        const codigoFiltro = item.tipoCodigo || item.tipoMovimentacao || "OUTROS";
        const rotulo = item.tipoDescricao || item.tipoMovimentacao || "OUTROS";
        const dir = item.direcao || "RECEBIDA";
        const ativa = tipoSelecionado === codigoFiltro && direcaoSelecionada === dir;
        return `
            <tr class="linha-clicavel ${ativa ? "table-active" : ""}"
                data-tipo="${escapeHtml(codigoFiltro)}"
                data-rotulo="${escapeHtml(rotulo)}"
                data-direcao="${escapeHtml(dir)}">
                <td>${escapeHtml(rotulo)}</td>
                <td class="text-end">${escapeHtml(item.qtdNotas ?? 0)}</td>
                <td class="text-end">${formatarMoeda(item.valorTotal)}</td>
            </tr>
        `;
    }).join("");

    let html = "";

    if (recebidas.length > 0) {
        html += montarLinhasGrupo(recebidas);
        html += `
            <tr class="linha-subtotal linha-subtotal-recebida">
                <td>SUBTOTAL RECEBIDAS</td>
                <td class="text-end">${escapeHtml(dados.qtdRecebidas ?? 0)}</td>
                <td class="text-end">${formatarMoeda(dados.valorRecebidas)}</td>
            </tr>
        `;
    }

    if (emitidas.length > 0) {
        html += montarLinhasGrupo(emitidas);
        html += `
            <tr class="linha-subtotal linha-subtotal-emitida">
                <td>SUBTOTAL EMITIDAS</td>
                <td class="text-end">${escapeHtml(dados.qtdEmitidas ?? 0)}</td>
                <td class="text-end">${formatarMoeda(dados.valorEmitidas)}</td>
            </tr>
        `;
    }

    html += `
        <tr class="linha-total-geral">
            <td>TOTAL GERAL</td>
            <td class="text-end">${escapeHtml(dados.qtdGeral ?? 0)}</td>
            <td class="text-end">${formatarMoeda(dados.valorGeral)}</td>
        </tr>
    `;

    tbody.innerHTML = html;

    tbody.querySelectorAll(".linha-clicavel").forEach((tr) => {
        tr.addEventListener("click", () => {
            const tipo = tr.dataset.tipo || "";
            const rotulo = tr.dataset.rotulo || tipo;
            const dir = tr.dataset.direcao || "";
            if (tipoSelecionado === tipo && direcaoSelecionada === dir) {
                tipoSelecionado = "";
                tipoRotuloSelecionado = "";
                direcaoSelecionada = "";
            } else {
                tipoSelecionado = tipo;
                tipoRotuloSelecionado = rotulo;
                direcaoSelecionada = dir;
            }
            atualizarIndicadorFiltro();
            carregarResumo();
        });
    });
}

function renderizarResumoDiario(dados) {
    const tbody = document.getElementById("corpoResumoDiario");
    const linhas = Array.isArray(dados.linhasDia) ? dados.linhasDia : [];
    const dataBr = formatarDataBr(dados.dataDiaria);

    if (linhas.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="3" class="text-center py-4 text-muted">Nenhuma movimentação na data selecionada.</td>
            </tr>
            <tr class="linha-total-dia">
                <td>TOTAL DO DIA ${dataBr ? `(${escapeHtml(dataBr)})` : ""}</td>
                <td class="text-end">0</td>
                <td class="text-end">${formatarMoeda(0)}</td>
            </tr>
        `;
        return;
    }

    let html = linhas.map((item) => {
        const rotulo = item.tipoDescricao || item.tipoMovimentacao || "OUTROS";
        return `
            <tr>
                <td>${escapeHtml(rotulo)}</td>
                <td class="text-end">${escapeHtml(item.qtdNotas ?? 0)}</td>
                <td class="text-end">${formatarMoeda(item.valorTotal)}</td>
            </tr>
        `;
    }).join("");

    html += `
        <tr class="linha-total-dia">
            <td>TOTAL DO DIA ${dataBr ? `(${escapeHtml(dataBr)})` : ""}</td>
            <td class="text-end">${escapeHtml(dados.qtdDia ?? 0)}</td>
            <td class="text-end">${formatarMoeda(dados.valorDia)}</td>
        </tr>
    `;

    tbody.innerHTML = html;
}

async function carregarResumo() {
    const inputData = document.getElementById("filtroDataDiaria");
    const inputIni = document.getElementById("resumoDataInicio");
    const inputFim = document.getElementById("resumoDataFim");

    const dataValor = inputData?.value || obterDataHojeIso();
    const { dataInicio, dataFim } = normalizarIntervaloDatas(inputIni?.value, inputFim?.value);

    if (inputIni) inputIni.value = dataInicio;
    if (inputFim) inputFim.value = dataFim;

    const params = new URLSearchParams({
        idFilial: obterFilialAtiva(),
        data: dataValor,
        dataInicio,
        dataFim
    });
    if (tipoSelecionado) {
        params.set("tipo", tipoSelecionado);
    }
    if (direcaoSelecionada) {
        params.set("direcao", direcaoSelecionada);
    }

    try {
        const resp = await fetch(`${API_RESUMO}?${params.toString()}`, {
            headers: AJAX_HEADERS,
            cache: "no-store"
        });
        const dados = await resp.json();

        if (!resp.ok) {
            throw new Error(dados.erro || `HTTP ${resp.status}`);
        }

        if (inputData && dados.dataDiaria) {
            inputData.value = dados.dataDiaria;
        }

        renderizarCards({
            qtdRecebidas: dados.qtdRecebidas ?? 0,
            valorRecebidas: dados.valorRecebidas ?? 0,
            qtdEmitidas: dados.qtdEmitidas ?? 0,
            valorEmitidas: dados.valorEmitidas ?? 0,
            qtdGeral: dados.qtdGeral ?? 0,
            valorGeral: dados.valorGeral ?? 0,
            dataDiaria: dados.dataDiaria || dataValor,
            qtdDia: dados.qtdDia ?? 0,
            valorDia: dados.valorDia ?? 0
        });
        renderizarResumoTotal(dados);
        renderizarResumoDiario(dados);
    } catch (err) {
        console.error("Erro ao carregar resumo de recebimento:", err);
        document.getElementById("corpoResumoTotal").innerHTML = `
            <tr><td colspan="3" class="text-center py-4 text-danger">Erro ao carregar resumo total.</td></tr>
        `;
        document.getElementById("corpoResumoDiario").innerHTML = `
            <tr><td colspan="3" class="text-center py-4 text-danger">Erro ao carregar resumo diário.</td></tr>
        `;
    }
}

document.addEventListener("click", (event) => {
    const btnFiltrar = event.target.closest("#btnFiltrarPeriodo");
    if (btnFiltrar) {
        event.preventDefault();
        periodoEditadoManualmente = true;
        carregarResumo();
        return;
    }

    const btnMesAtual = event.target.closest("#btnMesAtual");
    if (btnMesAtual) {
        event.preventDefault();
        aplicarPeriodoMesAtual(true);
        carregarResumo();
    }
});
	
document.addEventListener("DOMContentLoaded", () => {
    const inputData = document.getElementById("filtroDataDiaria");
    const inputIni = document.getElementById("resumoDataInicio");
    const inputFim = document.getElementById("resumoDataFim");

    if (inputData && !inputData.value) {
        inputData.value = obterDataHojeIso();
    }
    aplicarPeriodoMesAtual(true);

    [inputIni, inputFim].forEach((el) => {
        el?.addEventListener("change", () => {
            periodoEditadoManualmente = true;
            carregarResumo();
        });
        el?.addEventListener("keydown", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            periodoEditadoManualmente = true;
            carregarResumo();
        });
    });

    document.getElementById("btnFiltrarPeriodo")?.addEventListener("click", () => {
        periodoEditadoManualmente = true;
        carregarResumo();
    });

    document.getElementById("btnMesAtual")?.addEventListener("click", () => {
        aplicarPeriodoMesAtual(true);
        carregarResumo();
    });

    document.getElementById("btnFiltrarDiario")?.addEventListener("click", carregarResumo);
    document.getElementById("btnHojeDiario")?.addEventListener("click", () => {
        if (inputData) {
            inputData.value = obterDataHojeIso();
        }
        carregarResumo();
    });

    document.getElementById("btnLimparFiltroLinha")?.addEventListener("click", () => {
        tipoSelecionado = "";
        tipoRotuloSelecionado = "";
        direcaoSelecionada = "";
        atualizarIndicadorFiltro();
        carregarResumo();
    });

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState !== "visible" || periodoEditadoManualmente) return;
        const inicioEsperado = obterPrimeiroDiaMesIso();
        const hojeEsperado = obterDataHojeIso();
        if (inputIni?.value !== inicioEsperado || inputFim?.value !== hojeEsperado) {
            aplicarPeriodoMesAtual(true);
            carregarResumo();
        }
    });

    const selectFilialTopo = encontrarSelectFilial();
    if (selectFilialTopo) {
        selectFilialTopo.addEventListener("change", () => {
            document.body.dataset.idFilial = obterFilialAtiva();
            tipoSelecionado = "";
            tipoRotuloSelecionado = "";
            direcaoSelecionada = "";
            atualizarIndicadorFiltro();
            carregarResumo();
        });
    }

    carregarResumo();
});
const ctxPath = document.body.dataset.appContextPath || "";
const idFilialAtiva = document.body.dataset.idFilial || "6";
const API_RESUMO = `${ctxPath}/api/resumo-recebimento`;
const AJAX_HEADERS = { "X-Requested-With": "XMLHttpRequest" };

let tipoSelecionado = "";
let direcaoSelecionada = "";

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

const obterDataHojeIso = () => {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
};

function escapeHtml(texto) {
    return String(texto ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function atualizarIndicadorFiltro() {
    const badge = document.getElementById("filtroAtivoBadge");
    const btnLimpar = document.getElementById("btnLimparFiltroLinha");
    if (!badge || !btnLimpar) return;

    if (tipoSelecionado || direcaoSelecionada) {
        const partes = [direcaoSelecionada, tipoSelecionado].filter(Boolean);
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
                <td colspan="3" class="text-center py-4 text-muted">Nenhuma movimentação encontrada para esta filial.</td>
            </tr>
        `;
        return;
    }

    const montarLinhasGrupo = (lista) => lista.map((item) => {
        const tipo = item.tipoMovimentacao || "OUTROS";
        const dir = item.direcao || "RECEBIDA";
        const ativa = tipoSelecionado === tipo && direcaoSelecionada === dir;
        return `
            <tr class="linha-clicavel ${ativa ? "table-active" : ""}"
                data-tipo="${escapeHtml(tipo)}"
                data-direcao="${escapeHtml(dir)}">
                <td>${escapeHtml(tipo)}</td>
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
            const dir = tr.dataset.direcao || "";
            if (tipoSelecionado === tipo && direcaoSelecionada === dir) {
                tipoSelecionado = "";
                direcaoSelecionada = "";
            } else {
                tipoSelecionado = tipo;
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

    let html = linhas.map((item) => `
        <tr>
            <td>${escapeHtml(item.tipoMovimentacao || "OUTROS")}</td>
            <td class="text-end">${escapeHtml(item.qtdNotas ?? 0)}</td>
            <td class="text-end">${formatarMoeda(item.valorTotal)}</td>
        </tr>
    `).join("");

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
    const dataValor = inputData?.value || obterDataHojeIso();

    const params = new URLSearchParams({
        idFilial: idFilialAtiva,
        data: dataValor
    });
    if (tipoSelecionado) {
        params.set("tipo", tipoSelecionado);
    }

    try {
        const resp = await fetch(`${API_RESUMO}?${params.toString()}`, {
            headers: AJAX_HEADERS
        });
        const dados = await resp.json();

        if (!resp.ok) {
            throw new Error(dados.erro || `HTTP ${resp.status}`);
        }

        if (inputData && dados.dataDiaria) {
            inputData.value = dados.dataDiaria;
        }

        renderizarCards(dados);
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

document.addEventListener("DOMContentLoaded", () => {
    const inputData = document.getElementById("filtroDataDiaria");
    if (inputData && !inputData.value) {
        inputData.value = obterDataHojeIso();
    }

    document.getElementById("btnFiltrarDiario")?.addEventListener("click", carregarResumo);
    document.getElementById("btnHojeDiario")?.addEventListener("click", () => {
        if (inputData) {
            inputData.value = obterDataHojeIso();
        }
        carregarResumo();
    });

    document.getElementById("btnLimparFiltroLinha")?.addEventListener("click", () => {
        tipoSelecionado = "";
        direcaoSelecionada = "";
        atualizarIndicadorFiltro();
        carregarResumo();
    });

    carregarResumo();
});
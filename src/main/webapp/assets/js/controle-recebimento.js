const ctxPath = document.body.dataset.appContextPath || "";
const usuarioLogadoSessao = document.body.dataset.usuarioLogado || "";

const API_CONTROLE = `${ctxPath}/api/controle-recebimento`;
const AJAX_HEADERS = { "X-Requested-With": "XMLHttpRequest" };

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

let colunaOrdenacao = "id";
let direcaoOrdenacao = "desc"; // "asc" ou "desc"
let cacheRegistros = [];
let cacheTipos = [];
let cacheStatus = [];
let cachePlanejamentos = [];
const ITENS_POR_PAGINA = 15;
let paginaAtual = 1;

let modalMovimentacaoInstance = null;
let modalFotoInstance = null;

const MAX_TAMANHO_FOTO_BYTES = 1024 * 1024; // 1 MB

function validarArquivoFoto(file) {
    if (!file) {
        return "Selecione ou capture uma foto.";
    }
    if (file.size > MAX_TAMANHO_FOTO_BYTES) {
        const tamanhoMb = (file.size / (1024 * 1024)).toFixed(2);
        return `A imagem selecionada tem ${tamanhoMb} MB e ultrapassa o limite máximo de 1 MB.`;
    }
    return null;
}

const formatarMoeda = (valor) =>
    Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatarQtd = (qtd) => {
    const num = Number(qtd ?? 0);
    return Number.isInteger(num)
        ? String(num)
        : num.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
};

const formatarDataBr = (isoDate) => {
    if (!isoDate) return "-";
    const limpo = String(isoDate).slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(limpo);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : String(isoDate);
};

const obterDataHojeIso = () => {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
};

function normalizarBuscaTexto(valor) {
    return String(valor ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function itemCorrespondeBusca(item, termoBusca) {
    const termo = normalizarBuscaTexto(termoBusca);
    if (!termo) return true;

    const siglaPlanejamento = item.planejamento?.sigla || item.planejamentoSigla || "";
    const descPlanejamento = item.planejamento?.descricao || item.planejamentoDescricao || "";
    const dataIso = item.dataLancamento || item.dataRecebida || item.dataEmissao || "";

    const camposVisiveis = [
        item.id ? `#${item.id}` : "",
        item.id,
        item.tipoDescricao,
        item.tipoCodigo,
        item.tipoMovimentacao,
        siglaPlanejamento,
        descPlanejamento,
        item.direcao,
        item.parceiroNome,
        item.numeroNota,
        item.pedidoCross,
        item.dataEmissao,
        formatarDataBr(item.dataEmissao),
        item.dataRecebida,
        formatarDataBr(item.dataRecebida),
        dataIso,
        formatarDataBr(dataIso),
        item.qtdItens,
        formatarQtd(item.qtdItens),
        item.valorTotal,
        formatarMoeda(item.valorTotal),
        item.usuarioOperacao,
        item.responsavel,
        item.statusDescricao,
        item.statusCodigo,
        item.statusEntrada,
        item.motivoPendencia,
        item.observacao,
        item.qtdAnexos ?? item.totalAnexos
    ];

    const agregado = normalizarBuscaTexto(camposVisiveis.join(" "));
    const tokens = termo.split(/\s+/).filter(Boolean);
    return tokens.every((tok) => agregado.includes(tok));
}

function apenasDigitos(valor) {
    return String(valor || "").replace(/\D+/g, "");
}

function formatarMoedaDigitacao(valorOuCentavos) {
    const digitos = apenasDigitos(valorOuCentavos);
    if (!digitos) return "0,00";
    const numero = Number(digitos) / 100;
    return numero.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatarNumeroParaInputMoeda(valorDecimal) {
    const num = Number(valorDecimal || 0);
    if (!Number.isFinite(num) || num <= 0) return "0,00";
    return num.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function configurarMascarasCamposNumericos() {
    const inputNota = document.getElementById("movNumeroNota");
    const inputQtd = document.getElementById("movQtdItens");
    const inputValor = document.getElementById("movValorTotal");

    if (inputNota) {
        inputNota.addEventListener("input", () => {
            const limpo = apenasDigitos(inputNota.value);
            if (inputNota.value !== limpo) {
                inputNota.value = limpo;
            }
        });
    }

    if (inputQtd) {
        inputQtd.addEventListener("keydown", (e) => {
            if (e.key === "," || e.key === "." || e.key === "-" || e.key === "+") {
                e.preventDefault();
            }
        });
        inputQtd.addEventListener("input", () => {
            const limpo = apenasDigitos(inputQtd.value);
            if (inputQtd.value !== limpo) {
                inputQtd.value = limpo;
            }
        });
    }

    if (inputValor) {
        inputValor.addEventListener("input", () => {
            inputValor.value = formatarMoedaDigitacao(inputValor.value);
        });
        inputValor.addEventListener("focus", () => {
            if (!inputValor.value) inputValor.value = "0,00";
        });
    }
}

function encontrarSelectFilial() {
    const seletorDireto = document.querySelector(
        "#selectFilial, #filialAtiva, #seletorFilial, select[name='idFilial'], select[name='idFilialAtiva']"
    );
    if (seletorDireto) return seletorDireto;

    const candidatos = Array.from(document.querySelectorAll("select"));
    for (const sel of candidatos) {
        if (["filtroTipo", "filtroStatus", "movTipo", "movPlanejamento", "movDirecao", "movStatus", "fotoCategoria"].includes(sel.id)) {
            continue;
        }
        const idOuNome = `${sel.id || ""} ${sel.name || ""} ${sel.dataset.filial || ""}`.toLowerCase();
        const textoOpcoes = Array.from(sel.options).map((o) => o.textContent || "").join(" ");
        if (idOuNome.includes("filial") || idOuNome.includes("unidade") || textoOpcoes.includes(" - ")) {
            return sel;
        }
    }
    return null;
}

function obterValorOrdenacao(item, coluna) {
    switch (coluna) {
        case "id":
            return Number(item.id || 0);
        case "tipo":
            return `${item.tipoDescricao || item.tipoCodigo || item.tipoMovimentacao || ""} ${item.direcao || ""}`.trim().toLowerCase();
        case "planejamento":
            return String(item.planejamento?.sigla || item.planejamentoSigla || "").toLowerCase();
        case "parceiro":
            return String(item.parceiroNome || "").toLowerCase();
        case "nota":
            return String(item.numeroNota || "").toLowerCase();
        case "pedido":
            return String(item.pedidoCross || "").toLowerCase();
        case "emissao": {
            const iso = String(item.dataEmissao || "").slice(0, 10);
            const ts = iso ? Date.parse(iso) : 0;
            return Number.isNaN(ts) ? 0 : ts;
        }
        case "recebida": {
            const iso = String(item.dataRecebida || "").slice(0, 10);
            const ts = iso ? Date.parse(iso) : 0;
            return Number.isNaN(ts) ? 0 : ts;
        }
        case "data": {
            const iso = String(item.dataLancamento || item.dataRecebida || item.dataEmissao || "").slice(0, 10);
            const ts = iso ? Date.parse(iso) : 0;
            return Number.isNaN(ts) ? 0 : ts;
        }
        case "qtd":
            return Number(item.qtdItens ?? 0);
        case "valor":
            return Number(item.valorTotal ?? 0);
        case "usuario":
            return `${item.usuarioOperacao || ""} ${item.responsavel || ""}`.trim().toLowerCase();
        case "status":
            return String(item.statusDescricao || item.statusCodigo || item.statusEntrada || "").toLowerCase();
        default:
            return Number(item.id || 0);
    }
}

function ordenarRegistros(registros) {
    const lista = Array.isArray(registros) ? [...registros] : [];
    const fator = direcaoOrdenacao === "asc" ? 1 : -1;

    lista.sort((a, b) => {
        const va = obterValorOrdenacao(a, colunaOrdenacao);
        const vb = obterValorOrdenacao(b, colunaOrdenacao);

        if (typeof va === "number" && typeof vb === "number") {
            return (va - vb) * fator;
        }
        return String(va).localeCompare(String(vb), "pt-BR", { numeric: true, sensitivity: "base" }) * fator;
    });

    return lista;
}

function atualizarCabecalhosOrdenacao() {
    const thead = document.querySelector("#corpoTabelaRecebimento")?.closest("table")?.querySelector("thead");
    if (!thead) return;

    const ths = Array.from(thead.querySelectorAll("th"));
    const mapaColunas = [
        "id",           // 0: ID
        "tipo",         // 1: Tipo
        "planejamento", // 2: Planej.
        "parceiro",     // 3: Parceiro
        "nota",         // 4: Nº Nota
        "pedido",       // 5: Pedido Cross
        "emissao",      // 6: Emissão
        "recebida",     // 7: Recebida
        "data",         // 8: Lançamento
        "qtd",          // 9: Qtd
        "valor",        // 10: Valor (R$)
        "usuario",      // 11: Usuário / Resp.
        "status"        // 12: Status
    ];

    ths.forEach((th, idx) => {
        const colKey = mapaColunas[idx];
        if (!colKey) return;

        th.style.cursor = "pointer";
        th.style.userSelect = "none";
        th.dataset.sortCol = colKey;

        const baseLabel = th.dataset.sortLabel || th.textContent.replace(/[▲▼]/g, "").trim();
        th.dataset.sortLabel = baseLabel;

        const ativa = colunaOrdenacao === colKey;
        const icone = ativa ? (direcaoOrdenacao === "asc" ? " ▲" : " ▼") : "";
        th.innerHTML = `${escapeHtml(baseLabel)}<span class="text-primary ms-1">${icone}</span>`;

        if (!th.dataset.sortBound) {
            th.dataset.sortBound = "1";
            th.addEventListener("click", () => {
                if (colunaOrdenacao === colKey) {
                    direcaoOrdenacao = direcaoOrdenacao === "asc" ? "desc" : "asc";
                } else {
                    colunaOrdenacao = colKey;
                    direcaoOrdenacao = "asc";
                }
                paginaAtual = 1;
                renderizarTabela(cacheRegistros);
            });
        }
    });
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
        if (valorDataset) {
            return normalizarIdFilial(valorDataset);
        }
        if (sel.value) {
            return normalizarIdFilial(sel.value);
        }
        const textoOpcao = (opt?.textContent || "").trim();
        if (textoOpcao) {
            return normalizarIdFilial(textoOpcao);
        }
    }
    return normalizarIdFilial(document.body.dataset.idFilial || "6");
}

function escapeHtml(texto) {
    return String(texto ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

async function confirmarPadrao(titulo, mensagem, tipo = "warning") {
    if (typeof ModalService !== "undefined" && typeof ModalService.confirm === "function") {
        return await ModalService.confirm(titulo, mensagem, tipo);
    }
    return window.confirm(`${titulo}\n\n${mensagem}`);
}

async function alertaSucessoPadrao(titulo, mensagem) {
    if (typeof ModalService !== "undefined" && typeof ModalService.success === "function") {
        await ModalService.success(titulo, mensagem);
        return;
    }
    window.alert(`${titulo}\n\n${mensagem}`);
}

async function alertaErroPadrao(titulo, mensagem) {
    if (typeof ModalService !== "undefined" && typeof ModalService.error === "function") {
        await ModalService.error(titulo, mensagem);
        return;
    }
    window.alert(`${titulo}\n\n${mensagem}`);
}

function popularCombos(tipos, statusList, planejamentosList = []) {
    cacheTipos = Array.isArray(tipos) ? tipos : [];
    cacheStatus = Array.isArray(statusList) ? statusList : [];
    cachePlanejamentos = Array.isArray(planejamentosList) ? planejamentosList : [];

    const filtroTipo = document.getElementById("filtroTipo");
    const movTipo = document.getElementById("movTipo");
    const movPlanejamento = document.getElementById("movPlanejamento");
    const filtroStatus = document.getElementById("filtroStatus");
    const movStatus = document.getElementById("movStatus");

    if (filtroTipo) {
        filtroTipo.innerHTML = `<option value="TODOS">Todos os tipos</option>` + cacheTipos.map((t) =>
            `<option value="${escapeHtml(t.codigo)}" data-direcao="${escapeHtml(t.direcaoPadrao || "")}">${escapeHtml(t.descricao || t.codigo)}</option>`
        ).join("");
    }

    if (movTipo) {
        movTipo.innerHTML = cacheTipos.length
            ? cacheTipos.map((t) =>
                `<option value="${escapeHtml(t.codigo)}" data-direcao="${escapeHtml(t.direcaoPadrao || "")}">${escapeHtml(t.descricao || t.codigo)}</option>`
              ).join("")
            : `<option value="">Nenhum tipo cadastrado</option>`;
    }

    if (movPlanejamento) {
        const valorAtual = movPlanejamento.value;
        let opcoesPlan = `<option value="">Selecione...</option>`;
		opcoesPlan += cachePlanejamentos.map((p) => {
	        const siglaRaw = p.sigla || "";
	        const descRaw = p.descricao || "";
	        const textoOpcao = siglaRaw && descRaw ? `${siglaRaw} — ${descRaw}` : (descRaw || siglaRaw);
	        return `<option value="${escapeHtml(p.id)}" title="${escapeHtml(textoOpcao)}">${escapeHtml(textoOpcao)}</option>`;
	    }).join("");
        movPlanejamento.innerHTML = opcoesPlan;
        if (valorAtual) movPlanejamento.value = valorAtual;
    }

    if (filtroStatus) {
        const statusSemCancelado = cacheStatus.filter(
            (s) => String(s.codigo || "").toUpperCase() !== "CANCELADO"
        );
        const statusCancelado = cacheStatus.find(
            (s) => String(s.codigo || "").toUpperCase() === "CANCELADO"
        );

        let opcoesHtml = `<option value="ATIVOS" selected>Finalizados / Pendentes</option>`;
        opcoesHtml += `<option value="TODOS">Todos</option>`;
        opcoesHtml += statusSemCancelado.map((s) =>
            `<option value="${escapeHtml(s.codigo)}">${escapeHtml(s.descricao || s.codigo)}</option>`
        ).join("");
        opcoesHtml += statusCancelado
            ? `<option value="${escapeHtml(statusCancelado.codigo)}">${escapeHtml(statusCancelado.descricao || statusCancelado.codigo)}</option>`
            : `<option value="CANCELADO">Cancelado</option>`;

        filtroStatus.innerHTML = opcoesHtml;
        filtroStatus.value = "ATIVOS";
    }

    if (movStatus) {
        movStatus.innerHTML = cacheStatus.length
            ? cacheStatus.map((s) =>
                `<option value="${escapeHtml(s.codigo)}">${escapeHtml(s.descricao || s.codigo)}</option>`
              ).join("")
            : `<option value="">Nenhum status cadastrado</option>`;
    }
}

async function carregarOpcoes() {
    try {
        const resp = await fetch(`${API_CONTROLE}?acao=opcoes`, { headers: AJAX_HEADERS });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.erro || `HTTP ${resp.status}`);
        popularCombos(data.tipos, data.status, data.planejamentos);
    } catch (e) {
        console.error("Erro ao carregar tipos, status e planejamentos do banco:", e);
        popularCombos([], [], []);
    }
}

function badgeStatusHtml(codigo, descricao) {
    const cod = (codigo || "PENDENTE").toUpperCase();
    const rotulo = descricao || cod;
    if (cod === "FINALIZADO" || cod === "OK") {
        return `<span class="badge text-bg-success" title="${escapeHtml(rotulo)}">${escapeHtml(rotulo)}</span>`;
    }
    if (cod === "CANCELADO") {
        return `<span class="badge text-bg-danger" title="${escapeHtml(rotulo)}">${escapeHtml(rotulo)}</span>`;
    }
    return `<span class="badge text-bg-warning text-dark" title="${escapeHtml(rotulo)}">${escapeHtml(rotulo)}</span>`;
}

function atualizarKpis(registros) {
    const lista = Array.isArray(registros) ? registros : [];
    let somaValor = 0;
    let finalizados = 0;
    let pendentes = 0;
    let cancelados = 0;

    lista.forEach((item) => {
        const cod = String(item.statusCodigo || item.statusEntrada || "").toUpperCase();
        if (cod === "FINALIZADO" || cod === "OK") {
            finalizados++;
            somaValor += Number(item.valorTotal || 0);
        } else if (cod === "CANCELADO") {
            cancelados++;
        } else {
            pendentes++;
            somaValor += Number(item.valorTotal || 0);
        }
    });

    document.getElementById("kpiQtdRegistros").textContent = String(lista.length);
    document.getElementById("kpiValorTotal").textContent = formatarMoeda(somaValor);
    document.getElementById("kpiFinalizados").textContent = String(finalizados);
    document.getElementById("kpiPendentes").textContent = String(pendentes);
    document.getElementById("kpiCancelados").textContent = String(cancelados);
}

function renderizarPaginacao(totalItens, totalPaginas) {
    const infoEl = document.getElementById("paginacaoInfo");
    const ulEl = document.getElementById("paginacaoControles");
    if (!infoEl || !ulEl) return;

    if (totalItens === 0) {
        infoEl.textContent = "Mostrando 0 de 0 registros";
        ulEl.innerHTML = "";
        return;
    }

    const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA + 1;
    const fim = Math.min(paginaAtual * ITENS_POR_PAGINA, totalItens);
    infoEl.textContent = `Mostrando ${inicio} a ${fim} de ${totalItens} registros`;

    const btnItem = (label, page, disabled = false, active = false) => `
        <li class="page-item ${disabled ? "disabled" : ""} ${active ? "active" : ""}">
            <button type="button" class="page-link" data-page="${page}" ${disabled ? "disabled" : ""}>${label}</button>
        </li>
    `;

    let html = "";
    html += btnItem("&laquo; Primeira", 1, paginaAtual === 1);
    html += btnItem("Anterior", paginaAtual - 1, paginaAtual === 1);

    const maxBotoes = 5;
    let startPage = Math.max(1, paginaAtual - Math.floor(maxBotoes / 2));
    let endPage = Math.min(totalPaginas, startPage + maxBotoes - 1);
    if (endPage - startPage + 1 < maxBotoes) {
        startPage = Math.max(1, endPage - maxBotoes + 1);
    }

    if (startPage > 1) {
        html += btnItem("1", 1, false, paginaAtual === 1);
        if (startPage > 2) html += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
    }

    for (let p = startPage; p <= endPage; p++) {
        html += btnItem(String(p), p, false, p === paginaAtual);
    }

    if (endPage < totalPaginas) {
        if (endPage < totalPaginas - 1) html += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
        html += btnItem(String(totalPaginas), totalPaginas, false, paginaAtual === totalPaginas);
    }

    html += btnItem("Próximo", paginaAtual + 1, paginaAtual === totalPaginas);
    html += btnItem("Última &raquo;", totalPaginas, paginaAtual === totalPaginas);

    ulEl.innerHTML = html;

    ulEl.querySelectorAll("button[data-page]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const novaPagina = Number(btn.dataset.page);
            if (!novaPagina || novaPagina === paginaAtual || novaPagina < 1 || novaPagina > totalPaginas) return;
            paginaAtual = novaPagina;
            renderizarTabela(cacheRegistros);
        });
    });
}

function renderizarTabela(registros) {
    atualizarCabecalhosOrdenacao();
    const tbody = document.getElementById("corpoTabelaRecebimento");
    const lista = ordenarRegistros(registros);
    atualizarKpis(lista);

//parte 1
const totalPaginas = Math.max(1, Math.ceil(lista.length / ITENS_POR_PAGINA));
    if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;
    if (paginaAtual < 1) paginaAtual = 1;

    renderizarPaginacao(lista.length, totalPaginas);

    if (lista.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="15" class="text-center py-4 text-muted">Nenhum registro encontrado.</td>
            </tr>
        `;
        return;
    }

    const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA;
    const paginaLista = lista.slice(inicio, inicio + ITENS_POR_PAGINA);

    tbody.innerHTML = paginaLista.map((item) => {
        const id = item.id;
        const tipoTexto = item.tipoDescricao || item.tipoCodigo || item.tipoMovimentacao || "-";
        const direcaoTexto = item.direcao || "";
        const tipoHover = direcaoTexto ? `${tipoTexto} (${direcaoTexto})` : tipoTexto;

        const planSigla = item.planejamento?.sigla || item.planejamentoSigla || "-";
        const planDesc = item.planejamento?.descricao || item.planejamentoDescricao || planSigla;

        const statusCod = String(item.statusCodigo || item.statusEntrada || "PENDENTE").toUpperCase();
        const statusDesc = item.statusDescricao || statusCod;

        const usuarioOp = item.usuarioOperacao || "";
        const respTexto = item.responsavel || "";
        const usuarioResumo = usuarioOp && respTexto && usuarioOp !== respTexto
            ? `${usuarioOp} / ${respTexto}`
            : (usuarioOp || respTexto || "-");

        let usuarioCol = "-";
        if (usuarioOp && respTexto && usuarioOp !== respTexto) {
            usuarioCol = `<div class="fw-semibold small">${escapeHtml(usuarioOp)}</div><div class="text-muted small">${escapeHtml(respTexto)}</div>`;
        } else if (usuarioOp || respTexto) {
            usuarioCol = `<span class="small">${escapeHtml(usuarioOp || respTexto)}</span>`;
        }

        const dataEmissaoBr = formatarDataBr(item.dataEmissao);
        const dataRecebidaBr = formatarDataBr(item.dataRecebida);
        const dataIso = item.dataLancamento || item.dataRecebida || item.dataEmissao || "";
        const dataBr = formatarDataBr(dataIso);

        const qtdFotos = Number(item.qtdAnexos ?? item.totalAnexos ?? 0);
        const estaFinalizado = statusCod === "FINALIZADO" || statusCod === "OK";
        const estaCancelado = statusCod === "CANCELADO";
        const podeFinalizar = !estaFinalizado && !estaCancelado;
        const podeEditar = !estaFinalizado && !estaCancelado;
        const podeAnexarFoto = !estaFinalizado && !estaCancelado;

        return `
            <tr data-id="${escapeHtml(id)}" class="${estaCancelado ? "table-danger bg-opacity-10" : ""}">
                <td class="fw-semibold text-muted text-nowrap" title="ID #${escapeHtml(id)}">#${escapeHtml(id)}</td>
                <td title="${escapeHtml(tipoHover)}">
                    <div class="fw-semibold small">${escapeHtml(tipoTexto)}</div>
                    <div class="text-muted" style="font-size: 0.7rem;">${escapeHtml(direcaoTexto)}</div>
                </td>
                <td class="text-nowrap" title="${escapeHtml(planDesc)}">
                    <span class="badge text-bg-light border text-dark">${escapeHtml(planSigla)}</span>
                </td>
                <td title="${escapeHtml(item.parceiroNome || "-")}">${escapeHtml(item.parceiroNome || "-")}</td>
                <td class="text-nowrap" title="${escapeHtml(item.numeroNota || "-")}">${escapeHtml(item.numeroNota || "-")}</td>
                <td class="text-nowrap" title="${escapeHtml(item.pedidoCross || "-")}">${escapeHtml(item.pedidoCross || "-")}</td>
                <td class="text-nowrap" title="${escapeHtml(dataEmissaoBr)}">${escapeHtml(dataEmissaoBr)}</td>
                <td class="text-nowrap" title="${escapeHtml(dataRecebidaBr)}">${escapeHtml(dataRecebidaBr)}</td>
                <td class="text-nowrap" title="${escapeHtml(dataBr)}">${escapeHtml(dataBr)}</td>
                <td class="text-end text-nowrap" title="${escapeHtml(formatarQtd(item.qtdItens))}">${escapeHtml(formatarQtd(item.qtdItens))}</td>
                <td class="text-end fw-semibold text-nowrap" title="${escapeHtml(formatarMoeda(item.valorTotal))}">${formatarMoeda(item.valorTotal)}</td>
                <td title="${escapeHtml(usuarioResumo)}">${usuarioCol}</td>
                <td class="text-nowrap">${badgeStatusHtml(statusCod, statusDesc)}</td>
                <td class="text-nowrap">
                    ${podeAnexarFoto ? `
                        <button type="button" class="btn btn-outline-secondary btn-sm btn-foto" data-id="${escapeHtml(id)}" title="Gerenciar / anexar foto">
                            <i class="bi bi-camera"></i> ${escapeHtml(qtdFotos)}
                        </button>
                    ` : (qtdFotos > 0 ? `
                        <button type="button" class="btn btn-outline-info btn-sm btn-ver-foto" data-id="${escapeHtml(id)}" title="Visualizar foto(s) anexada(s)">
                            <i class="bi bi-eye"></i> ${escapeHtml(qtdFotos)}
                        </button>
                    ` : `
                        <span class="text-muted small" title="Sem fotos anexadas">
                            <i class="bi bi-camera"></i> 0
                        </span>
                    `)}
                </td>
                <td class="text-end text-nowrap">
                    <div class="btn-group btn-group-sm recebimento-acoes-grupo" role="group">
                        ${podeFinalizar ? `
                            <button type="button" class="btn btn-outline-success btn-finalizar" data-id="${escapeHtml(id)}" title="Finalizar movimentação">
                                <i class="bi bi-check2-circle"></i> Finalizar
                            </button>
                        ` : ""}
                        ${podeEditar ? `
                            <button type="button" class="btn btn-outline-primary btn-editar" data-id="${escapeHtml(id)}" title="Editar movimentação">
                                <i class="bi bi-pencil"></i> Editar
                            </button>
                        ` : ""}
                        ${!estaCancelado ? `
                            <button type="button" class="btn btn-outline-danger btn-excluir" data-id="${escapeHtml(id)}" title="Cancelar / excluir movimentação">
                                <i class="bi bi-trash"></i> Excluir
                            </button>
                        ` : ""}
                    </div>
                </td>
            </tr>
        `;
    }).join("");

    tbody.querySelectorAll(".btn-editar").forEach((btn) => {
        btn.addEventListener("click", () => abrirModalEdicao(Number(btn.dataset.id)));
    });

    tbody.querySelectorAll(".btn-finalizar").forEach((btn) => {
        btn.addEventListener("click", () => finalizarMovimentacao(Number(btn.dataset.id)));
    });

    tbody.querySelectorAll(".btn-excluir").forEach((btn) => {
        btn.addEventListener("click", () => excluirMovimentacao(Number(btn.dataset.id)));
    });

    tbody.querySelectorAll(".btn-foto").forEach((btn) => {
        btn.addEventListener("click", () => abrirModalFoto(Number(btn.dataset.id)));
    });

    tbody.querySelectorAll(".btn-ver-foto").forEach((btn) => {
        btn.addEventListener("click", () => abrirVisualizacaoAnexos(Number(btn.dataset.id)));
    });
}

function garantirModalVisualizacaoAnexos() {
    let modalEl = document.getElementById("modalVisualizarAnexos");
    if (!modalEl) {
        modalEl = document.createElement("div");
        modalEl.className = "modal fade";
        modalEl.id = "modalVisualizarAnexos";
        modalEl.tabIndex = -1;
        modalEl.setAttribute("aria-hidden", "true");
        modalEl.innerHTML = `
            <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title" id="tituloModalVisualizarAnexos">Fotos Anexadas</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
                    </div>
                    <div class="modal-body" id="corpoModalVisualizarAnexos"></div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Fechar</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);
    }
    return bootstrap.Modal.getOrCreateInstance(modalEl);
}

async function abrirVisualizacaoAnexos(idNota) {
    const item = cacheRegistros.find((r) => Number(r.id) === Number(idNota));
    const modalInstance = garantirModalVisualizacaoAnexos();
    const tituloEl = document.getElementById("tituloModalVisualizarAnexos");
    const corpoEl = document.getElementById("corpoModalVisualizarAnexos");

    if (tituloEl) {
        tituloEl.textContent = `Fotos Anexadas — Nota ${item?.numeroNota || `#${idNota}`}`;
    }
    if (corpoEl) {
        corpoEl.innerHTML = `<div class="text-center py-4 text-muted">Carregando anexos...</div>`;
    }

    modalInstance.show();

    try {
        const resp = await fetch(`${API_CONTROLE}?acao=listar_anexos&idNota=${encodeURIComponent(idNota)}`, {
            headers: AJAX_HEADERS
        });
        const anexos = await resp.json();
        if (!resp.ok) {
            throw new Error(anexos.erro || `HTTP ${resp.status}`);
        }

        if (!Array.isArray(anexos) || anexos.length === 0) {
            corpoEl.innerHTML = `<div class="text-center py-4 text-muted">Nenhuma foto encontrada para esta movimentação.</div>`;
            return;
        }

        corpoEl.innerHTML = `
            <div class="row g-3">
                ${anexos.map((anexo) => {
                    const urlImg = `${API_CONTROLE}?acao=ver_anexo&idAnexo=${encodeURIComponent(anexo.id)}`;
                    const nome = escapeHtml(anexo.nomeArquivo || `Anexo #${anexo.id}`);
                    const cat = escapeHtml(anexo.categoria || "-");
                    const enviado = escapeHtml(anexo.enviadoPor || "-");
                    return `
                        <div class="col-md-6">
                            <div class="card h-100">
                                <a href="${urlImg}" target="_blank" rel="noopener">
                                    <img src="${urlImg}" alt="${nome}" class="card-img-top" style="max-height: 280px; object-fit: contain; background: #f8f9fa;">
                                </a>
                                <div class="card-body p-2 small">
                                    <div class="fw-semibold text-truncate" title="${nome}">${nome}</div>
                                    <div class="text-muted">Categoria: ${cat} | Enviado por: ${enviado}</div>
                                </div>
                            </div>
                        </div>
                    `;
                }).join("")}
            </div>
        `;
    } catch (err) {
        if (corpoEl) {
            corpoEl.innerHTML = `<div class="text-center py-4 text-danger">Erro ao carregar anexos: ${escapeHtml(err.message)}</div>`;
        }
    }
}

async function carregarRegistros() {
    const filtroDataInicioEl = document.getElementById("filtroDataInicio");
    const filtroDataFimEl = document.getElementById("filtroDataFim");

    let dataInicio = filtroDataInicioEl?.value || "";
    let dataFim = filtroDataFimEl?.value || "";

    // Se o usuário inverter as datas, normaliza para não retornar vazio por engano
    if (dataInicio && dataFim && dataInicio > dataFim) {
        const temp = dataInicio;
        dataInicio = dataFim;
        dataFim = temp;
        if (filtroDataInicioEl) filtroDataInicioEl.value = dataInicio;
        if (filtroDataFimEl) filtroDataFimEl.value = dataFim;
    }

    const termoBusca = (document.getElementById("filtroBusca")?.value || "").trim();

    const params = new URLSearchParams({
        idFilial: obterFilialAtiva(),
        tipo: document.getElementById("filtroTipo")?.value || "TODOS",
        status: document.getElementById("filtroStatus")?.value || "ATIVOS",
        busca: termoBusca
    });
    if (dataInicio) params.set("dataInicio", dataInicio);
    if (dataFim) params.set("dataFim", dataFim);

    const tbody = document.getElementById("corpoTabelaRecebimento");
    try {
        const resp = await fetch(`${API_CONTROLE}?${params.toString()}`, {
            headers: AJAX_HEADERS
        });
        const dados = await resp.json();

        if (!resp.ok) {
            throw new Error(dados.erro || `HTTP ${resp.status}`);
        }

        const todos = Array.isArray(dados) ? dados : [];

        cacheRegistros = todos.filter((item) => {
            const dataItem = String(item.dataLancamento || item.dataRecebida || item.dataEmissao || "").slice(0, 10);
            if (dataInicio && (!dataItem || dataItem < dataInicio)) return false;
            if (dataFim && (!dataItem || dataItem > dataFim)) return false;
            if (!itemCorrespondeBusca(item, termoBusca)) return false;
            return true;
        });

        paginaAtual = 1;
        renderizarTabela(cacheRegistros);
        if (typeof sincronizarPendenciasRecebimentoTopbar === "function") {
            sincronizarPendenciasRecebimentoTopbar();
        }
    } catch (err) {
        console.error("Erro ao carregar movimentações:", err);
        tbody.innerHTML = `
            <tr>
                <td colspan="15" class="text-center py-4 text-danger">Erro ao carregar registros.</td>
            </tr>
        `;
    }
}

function sincronizarDirecaoComTipo() {
    const selectTipo = document.getElementById("movTipo");
    const selectDirecao = document.getElementById("movDirecao");
    if (!selectTipo || !selectDirecao) return;

    const opt = selectTipo.options[selectTipo.selectedIndex];
    const dirPadrao = opt?.dataset?.direcao;
    if (dirPadrao === "RECEBIDA" || dirPadrao === "EMITIDA") {
        selectDirecao.value = dirPadrao;
    }
}

function limparCamposModalMovimentacao() {
    const isEdicao = (document.getElementById("movAcao")?.value || "").toLowerCase() === "editar";
    const idEdicao = Number(document.getElementById("movIdNota")?.value || 0);

    if (isEdicao && idEdicao > 0) {
        const item = cacheRegistros.find((r) => Number(r.id) === idEdicao);
        if (item) {
            document.getElementById("movTipo").value = item.tipoCodigo || item.tipoMovimentacao || "";
            document.getElementById("movPlanejamento").value = item.idPlanejamento ?? item.planejamento?.id ?? "";
            document.getElementById("movDirecao").value = item.direcao || "RECEBIDA";
            document.getElementById("movStatus").value = item.statusCodigo || item.statusEntrada || "PENDENTE";
            document.getElementById("movParceiro").value = item.parceiroNome || "";
            document.getElementById("movNumeroNota").value = apenasDigitos(item.numeroNota || "");
            document.getElementById("movPedidoCross").value = item.pedidoCross || "";
            document.getElementById("movDataEmissao").value = item.dataEmissao || "";
            document.getElementById("movDataRecebida").value = item.dataRecebida || "";
            document.getElementById("movDataLancamento").value = item.dataLancamento || obterDataHojeIso();
            document.getElementById("movQtdItens").value = apenasDigitos(item.qtdItens ?? 1) || "1";
            document.getElementById("movValorTotal").value = formatarNumeroParaInputMoeda(item.valorTotal);
            document.getElementById("movResponsavel").value = item.responsavel || usuarioLogadoSessao || "";
            document.getElementById("movMotivoPendencia").value = item.motivoPendencia || "";
            document.getElementById("movObservacao").value = item.observacao || "";
            return;
        }
    }

    document.getElementById("formMovimentacao")?.reset();
    document.getElementById("movPlanejamento").value = "";
    document.getElementById("movDataEmissao").value = "";
    document.getElementById("movDataRecebida").value = "";
    document.getElementById("movDataLancamento").value = obterDataHojeIso();
    document.getElementById("movQtdItens").value = "1";
    document.getElementById("movValorTotal").value = "0,00";
    if (usuarioLogadoSessao) {
        document.getElementById("movResponsavel").value = usuarioLogadoSessao;
    }

    const selectTipo = document.getElementById("movTipo");
    if (selectTipo && selectTipo.options.length > 0) {
        selectTipo.selectedIndex = 0;
        sincronizarDirecaoComTipo();
    }

    const selectStatus = document.getElementById("movStatus");
    if (selectStatus) {
        const optPendente = Array.from(selectStatus.options).find((o) => o.value === "PENDENTE");
        if (optPendente) selectStatus.value = "PENDENTE";
    }
}

function abrirModalNovo() {
    document.getElementById("formMovimentacao").reset();
    document.getElementById("movIdNota").value = "";
    document.getElementById("movAcao").value = "criar";
    document.getElementById("tituloModalMovimentacao").textContent = "Nova Movimentação";
    document.getElementById("movPlanejamento").value = "";
    document.getElementById("movDataEmissao").value = "";
    document.getElementById("movDataRecebida").value = "";
    document.getElementById("movDataLancamento").value = obterDataHojeIso();
    document.getElementById("movQtdItens").value = "1";
    document.getElementById("movValorTotal").value = "0,00";
    if (usuarioLogadoSessao) {
        document.getElementById("movResponsavel").value = usuarioLogadoSessao;
    }

    const selectTipo = document.getElementById("movTipo");
    if (selectTipo && selectTipo.options.length > 0) {
        selectTipo.selectedIndex = 0;
        sincronizarDirecaoComTipo();
    }

    const selectStatus = document.getElementById("movStatus");
    if (selectStatus) {
        const optPendente = Array.from(selectStatus.options).find((o) => o.value === "PENDENTE");
        if (optPendente) selectStatus.value = "PENDENTE";
    }

    modalMovimentacaoInstance.show();
    setTimeout(() => document.getElementById("movTipo")?.focus(), 150);
}

async function abrirModalEdicao(idNota) {
    const item = cacheRegistros.find((r) => Number(r.id) === Number(idNota));
    if (!item) return;

    const statusCod = String(item.statusCodigo || item.statusEntrada || "").toUpperCase();
    if (statusCod === "FINALIZADO" || statusCod === "OK" || statusCod === "CANCELADO") {
        await alertaErroPadrao(
            "Edição não permitida",
            "Esta movimentação já está finalizada ou cancelada e não pode ser editada."
        );
        return;
    }

    document.getElementById("formMovimentacao").reset();
    document.getElementById("movIdNota").value = String(item.id);
    document.getElementById("movAcao").value = "editar";
    document.getElementById("tituloModalMovimentacao").textContent = `Editar Movimentação #${item.id}`;

    document.getElementById("movTipo").value = item.tipoCodigo || item.tipoMovimentacao || "";
    document.getElementById("movPlanejamento").value = item.idPlanejamento ?? item.planejamento?.id ?? "";
    document.getElementById("movDirecao").value = item.direcao || "RECEBIDA";
    document.getElementById("movStatus").value = item.statusCodigo || item.statusEntrada || "PENDENTE";
    document.getElementById("movParceiro").value = item.parceiroNome || "";
    document.getElementById("movNumeroNota").value = apenasDigitos(item.numeroNota || "");
    document.getElementById("movPedidoCross").value = item.pedidoCross || "";
    document.getElementById("movDataEmissao").value = item.dataEmissao || "";
    document.getElementById("movDataRecebida").value = item.dataRecebida || "";
    document.getElementById("movDataLancamento").value = item.dataLancamento || obterDataHojeIso();
    document.getElementById("movQtdItens").value = apenasDigitos(item.qtdItens ?? 1) || "1";
    document.getElementById("movValorTotal").value = formatarNumeroParaInputMoeda(item.valorTotal);
    document.getElementById("movResponsavel").value = item.responsavel || usuarioLogadoSessao || "";
    document.getElementById("movMotivoPendencia").value = item.motivoPendencia || "";
    document.getElementById("movObservacao").value = item.observacao || "";

    modalMovimentacaoInstance.show();
    setTimeout(() => document.getElementById("movParceiro")?.focus(), 150);
}

async function salvarMovimentacao(event) {
    event.preventDefault();
    const form = event.currentTarget;

    const tipoMovimentacao = (document.getElementById("movTipo")?.value || "").trim();
    const idPlanejamento = (document.getElementById("movPlanejamento")?.value || "").trim();
    const direcao = (document.getElementById("movDirecao")?.value || "").trim();
    const statusEntrada = (document.getElementById("movStatus")?.value || "").trim();
    const parceiroNome = (document.getElementById("movParceiro")?.value || "").trim();
    const numeroNota = (document.getElementById("movNumeroNota")?.value || "").trim();
    const pedidoCross = (document.getElementById("movPedidoCross")?.value || "").trim();
    const dataEmissao = (document.getElementById("movDataEmissao")?.value || "").trim();
    const dataRecebida = (document.getElementById("movDataRecebida")?.value || "").trim();
    const dataLancamento = (document.getElementById("movDataLancamento")?.value || "").trim();
    const qtdRaw = (document.getElementById("movQtdItens")?.value || "").trim();
    const valorRaw = (document.getElementById("movValorTotal")?.value || "")
        .trim()
        .replace(/\./g, "")
        .replace(",", ".");
    const responsavel = (document.getElementById("movResponsavel")?.value || "").trim();
    const motivoPendencia = (document.getElementById("movMotivoPendencia")?.value || "").trim();

    if (
        !tipoMovimentacao ||
        !idPlanejamento ||
        !direcao ||
        !statusEntrada ||
        !parceiroNome ||
        !numeroNota ||
        !pedidoCross ||
        !dataEmissao ||
        !dataRecebida ||
        !dataLancamento ||
        !qtdRaw ||
        !valorRaw ||
        !responsavel ||
        !motivoPendencia
    ) {
        await alertaErroPadrao(
            "Campos Obrigatórios",
            "Preencha todos os campos obrigatórios antes de salvar (incluindo Planejamento, Data Emissão e Data Recebida). Apenas Observação é opcional."
        );
        return;
    }

    if (dataRecebida < dataEmissao) {
        await alertaErroPadrao(
            "Datas Inconsistentes",
            "A Data Recebida não pode ser menor que a Data de Emissão."
        );
        document.getElementById("movDataRecebida")?.focus();
        return;
    }

    if (dataEmissao > dataLancamento) {
        await alertaErroPadrao(
            "Datas Inconsistentes",
            "A Data de Emissão não pode ser maior que a Data de Lançamento."
        );
        document.getElementById("movDataEmissao")?.focus();
        return;
    }

    if (dataRecebida > dataLancamento) {
        await alertaErroPadrao(
            "Datas Inconsistentes",
            "A Data Recebida não pode ser maior que a Data de Lançamento."
        );
        document.getElementById("movDataRecebida")?.focus();
        return;
    }

    const qtdNum = Number(qtdRaw);
    if (!Number.isFinite(qtdNum) || !Number.isInteger(qtdNum) || qtdNum <= 0) {
        await alertaErroPadrao(
            "Quantidade Inválida",
            "A quantidade de itens deve ser um número inteiro maior que zero."
        );
        document.getElementById("movQtdItens")?.focus();
        return;
    }

    const valorNum = Number(valorRaw);
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
        await alertaErroPadrao(
            "Valor Inválido",
            "O valor total da nota deve ser maior que zero."
        );
        document.getElementById("movValorTotal")?.focus();
        return;
    }

    const body = new URLSearchParams(new FormData(form));
    body.set("idFilial", obterFilialAtiva());
    body.set("qtdItens", String(qtdNum));
    body.set("valorTotal", String(valorNum));

    try {
        const resp = await fetch(API_CONTROLE, {
            method: "POST",
            headers: {
                ...AJAX_HEADERS,
                "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"
            },
            body: body.toString()
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
            throw new Error(data.erro || "Falha ao salvar movimentação.");
        }

        modalMovimentacaoInstance.hide();
        await carregarRegistros();
        await alertaSucessoPadrao("Sucesso", data.mensagem || "Movimentação salva com sucesso.");
    } catch (err) {
        await alertaErroPadrao("Atenção", err.message);
    }
}

async function finalizarMovimentacao(idNota) {
    const confirmado = await confirmarPadrao(
        "Finalizar Movimentação",
        "Confirmar a finalização desta movimentação?",
        "warning"
    );
    if (!confirmado) return;

    const body = new URLSearchParams({
        acao: "finalizar",
        idNota: String(idNota)
    });

    try {
        const resp = await fetch(API_CONTROLE, {
            method: "POST",
            headers: {
                ...AJAX_HEADERS,
                "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"
            },
            body: body.toString()
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
            throw new Error(data.erro || "Não foi possível finalizar.");
        }
        await carregarRegistros();
        await alertaSucessoPadrao("Sucesso", "Movimentação finalizada com sucesso.");
    } catch (err) {
        await alertaErroPadrao("Atenção", err.message);
    }
}

async function excluirMovimentacao(idNota) {
    const confirmado = await confirmarPadrao(
        "Confirmar Exclusão",
        "Deseja realmente cancelar e excluir esta movimentação?",
        "warning"
    );
    if (!confirmado) return;

    try {
        const body = new URLSearchParams({
            acao: "excluir",
            idNota: String(idNota)
        });

        const resp = await fetch(API_CONTROLE, {
            method: "POST",
            headers: {
                ...AJAX_HEADERS,
                "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"
            },
            body: body.toString()
        });

        const textoResposta = await resp.text();
        let data = {};
        try {
            data = textoResposta ? JSON.parse(textoResposta) : {};
        } catch (e) {
            data = { erro: textoResposta };
        }

        if (!resp.ok || !data.ok) {
            throw new Error(data.erro || "Não foi possível excluir a movimentação.");
        }

        await carregarRegistros();
        await alertaSucessoPadrao("Sucesso", "Movimentação excluída com sucesso.");
    } catch (err) {
        console.error("Erro ao excluir:", err);
        await alertaErroPadrao("Atenção", err.message);
    }
}

async function abrirModalFoto(idNota) {
    const item = cacheRegistros.find((r) => Number(r.id) === Number(idNota));
    if (!item) return;

    const statusCod = String(item.statusCodigo || item.statusEntrada || "").toUpperCase();
    if (statusCod === "FINALIZADO" || statusCod === "OK" || statusCod === "CANCELADO") {
        await alertaErroPadrao(
            "Anexo não permitido",
            "Não é possível anexar imagens em movimentações finalizadas ou canceladas."
        );
        return;
    }

    document.getElementById("formFoto").reset();
    document.getElementById("fotoIdNota").value = String(idNota);
    document.getElementById("fotoNotaLabel").textContent = item?.numeroNota || `#${idNota}`;

    const preview = document.getElementById("previewFoto");
    if (preview) {
        preview.src = "";
        preview.classList.add("d-none");
    }

    modalFotoInstance.show();
}

async function enviarFoto(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const inputFoto = document.getElementById("fotoArquivo");
    const file = inputFoto?.files?.[0];

    const erro = validarArquivoFoto(file);
    if (erro) {
        await alertaErroPadrao("Atenção", erro);
        return;
    }

    const formData = new FormData(form);

    try {
        const resp = await fetch(API_CONTROLE, {
            method: "POST",
            headers: AJAX_HEADERS,
            body: formData
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
            throw new Error(data.erro || "Falha ao enviar foto.");
        }
        modalFotoInstance.hide();
        await carregarRegistros();
        await alertaSucessoPadrao("Sucesso", "Imagem anexada à movimentação com sucesso.");
    } catch (err) {
        await alertaErroPadrao("Atenção", err.message);
    }
}

function configurarNavegacaoPorEnter() {
    const form = document.getElementById("formMovimentacao");
    if (!form) return;

    form.addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;

        const target = event.target;
        if (!target || target.tagName === "TEXTAREA") return;

        event.preventDefault();

        const campos = Array.from(form.querySelectorAll(".nav-enter")).filter((el) => !el.disabled);
        const idx = campos.indexOf(target);

        if (idx >= 0 && idx < campos.length - 1) {
            campos[idx + 1].focus();
        } else {
            document.getElementById("btnSalvarMovimentacao")?.focus();
        }
    });
}

document.addEventListener("DOMContentLoaded", async () => {
    modalMovimentacaoInstance = new bootstrap.Modal(document.getElementById("modalMovimentacao"));
    modalFotoInstance = new bootstrap.Modal(document.getElementById("modalFoto"));

    configurarNavegacaoPorEnter();
    configurarMascarasCamposNumericos();

    const hojeIso = obterDataHojeIso();
    const filtroDataInicio = document.getElementById("filtroDataInicio");
    const filtroDataFim = document.getElementById("filtroDataFim");
    if (filtroDataInicio && !filtroDataInicio.value) {
        filtroDataInicio.value = hojeIso;
    }
    if (filtroDataFim && !filtroDataFim.value) {
        filtroDataFim.value = hojeIso;
    }

    document.getElementById("btnLimparMovimentacao")?.addEventListener("click", limparCamposModalMovimentacao);

    document.getElementById("fotoArquivo")?.addEventListener("change", async (e) => {
        const input = e.target;
        const file = input.files?.[0];
        const preview = document.getElementById("previewFoto");

        if (!file) {
            if (preview) {
                preview.src = "";
                preview.classList.add("d-none");
            }
            return;
        }

        const erro = validarArquivoFoto(file);
        if (erro) {
            input.value = "";
            if (preview) {
                preview.src = "";
                preview.classList.add("d-none");
            }
            await alertaErroPadrao("Arquivo Muito Grande", erro);
            return;
        }

        if (preview) {
            preview.src = URL.createObjectURL(file);
            preview.classList.remove("d-none");
        }
    });

    document.getElementById("btnNovaMovimentacao")?.addEventListener("click", abrirModalNovo);
    document.getElementById("movTipo")?.addEventListener("change", sincronizarDirecaoComTipo);
    document.getElementById("formMovimentacao")?.addEventListener("submit", salvarMovimentacao);
    document.getElementById("formFoto")?.addEventListener("submit", enviarFoto);

    document.getElementById("btnFiltrar")?.addEventListener("click", carregarRegistros);
    document.getElementById("btnLimpar")?.addEventListener("click", () => {
        document.getElementById("filtroTipo").value = "TODOS";
        document.getElementById("filtroStatus").value = "ATIVOS";
        document.getElementById("filtroBusca").value = "";

        const hojeLimpar = obterDataHojeIso();
        const fIni = document.getElementById("filtroDataInicio");
        const fFim = document.getElementById("filtroDataFim");
        if (fIni) fIni.value = hojeLimpar;
        if (fFim) fFim.value = hojeLimpar;

        carregarRegistros();
    });

    const camposFiltroEnter = [
        "filtroDataInicio",
        "filtroDataFim",
        "filtroTipo",
        "filtroStatus",
        "filtroBusca"
    ];

    camposFiltroEnter.forEach((id) => {
        document.getElementById(id)?.addEventListener("keydown", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            const btnFiltrar = document.getElementById("btnFiltrar");
            if (btnFiltrar && !btnFiltrar.disabled) {
                btnFiltrar.click();
            } else {
                carregarRegistros();
            }
        });
    });

    const selectFilialTopo = encontrarSelectFilial();
    if (selectFilialTopo) {
        selectFilialTopo.addEventListener("change", () => {
            document.body.dataset.idFilial = obterFilialAtiva();
            carregarRegistros();
        });
    }

    await carregarOpcoes();
    await carregarRegistros();
});
(() => {
    const body = document.body;
    const CTX = body.dataset.appContextPath || body.dataset.ctx || "";
    const USUARIO_LOGADO = body.dataset.usuarioLogado || "";
    const API_GARANTIAS = `${CTX}/api/garantias`;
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

    const SLA_FALLBACK = [
        { codigo: "URGENTE_15", descricao: "Urgente +15 dias",     corHex: "#dc3545", badgeClass: "bg-danger" },
        { codigo: "RECUSADO",   descricao: "Recusado / Cancelado", corHex: "#dc3545", badgeClass: "bg-danger" },
        { codigo: "SEM_DATA",   descricao: "Sem data",             corHex: "#ffc107", badgeClass: "bg-warning text-dark" },
        { codigo: "CONCLUIDO",  descricao: "Concluído",            corHex: "#198754", badgeClass: "bg-success" },
        { codigo: "NO_PRAZO",   descricao: "No prazo",             corHex: "#0d6efd", badgeClass: "bg-primary" }
    ];

    const PAGE_SIZE = 15;

    let etapasCache = [];
    let planejamentosCache = [];
    let slasCache = [...SLA_FALLBACK];
    let registrosCache = [];
    let registrosOrdenadosCache = [];
    let modalGarantiaInstance = null;
    let modalHistoricoInstance = null;

    let sortCampo = "id";
    let sortDirecao = "desc"; // "asc" | "desc"
    let paginaAtual = 1;

    document.addEventListener("DOMContentLoaded", async () => {
        const elGarantia = document.getElementById("modalGarantia");
        const elHistorico = document.getElementById("modalHistorico");

        if (window.bootstrap?.Modal) {
            if (elGarantia) modalGarantiaInstance = bootstrap.Modal.getOrCreateInstance(elGarantia);
            if (elHistorico) modalHistoricoInstance = bootstrap.Modal.getOrCreateInstance(elHistorico);
        }

        bindEventos();
        atualizarIndicadoresOrdenacao();

        try {
            await carregarOpcoes();
        } catch (err) {
            console.error("Falha ao carregar opções de garantias:", err);
            popularSelectSla(SLA_FALLBACK);
        }

        try {
            await atualizarTudo();
        } catch (err) {
            console.error("Falha ao carregar dados iniciais de garantias:", err);
        }
    });

    function bindEventos() {
        document.getElementById("btnNovaGarantia")?.addEventListener("click", abrirModalNova);
        document.getElementById("btnFiltrar")?.addEventListener("click", () => {
            paginaAtual = 1;
            atualizarTudo();
        });
        document.getElementById("btnLimparFiltros")?.addEventListener("click", limparFiltros);
        document.getElementById("formGarantia")?.addEventListener("submit", salvarGarantia);

        document.getElementById("garSla")?.addEventListener("change", aplicarCorSelectSla);

        document.getElementById("filtroEtapa")?.addEventListener("change", () => {
            paginaAtual = 1;
            atualizarTudo();
        });
        document.getElementById("filtroSla")?.addEventListener("change", () => {
            paginaAtual = 1;
            atualizarTudo();
        });
        document.getElementById("filtroBusca")?.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                paginaAtual = 1;
                atualizarTudo();
            }
        });

        document.querySelectorAll("thead th[data-sort]").forEach((th) => {
            th.addEventListener("click", () => {
                const campo = th.dataset.sort;
                if (!campo) return;
                if (sortCampo === campo) {
                    sortDirecao = sortDirecao === "asc" ? "desc" : "asc";
                } else {
                    sortCampo = campo;
                    sortDirecao = campo === "id" ? "desc" : "asc";
                }
                paginaAtual = 1;
                atualizarIndicadoresOrdenacao();
                aplicarOrdenacaoERender();
            });
        });

        document.getElementById("btnCtrlPagAnterior")?.addEventListener("click", () => {
            if (paginaAtual > 1) {
                paginaAtual -= 1;
                renderPaginaTabela();
            }
        });

        document.getElementById("btnCtrlPagProxima")?.addEventListener("click", () => {
            const totalPaginas = Math.max(1, Math.ceil(registrosOrdenadosCache.length / PAGE_SIZE));
            if (paginaAtual < totalPaginas) {
                paginaAtual += 1;
                renderPaginaTabela();
            }
        });

        document.querySelectorAll(".gar-kpi-card[data-sla-filter]").forEach((card) => {
            card.addEventListener("click", () => {
                const sla = card.dataset.slaFilter;
                const filtroSla = document.getElementById("filtroSla");
                if (filtroSla) filtroSla.value = sla;
                paginaAtual = 1;
                atualizarTudo();
            });
        });

        document.getElementById("tbodyGarantias")?.addEventListener("click", onTabelaClick);

        const seletorFilial = document.querySelector(
            "#selectFilial, #filialAtiva, #seletorFilial, select[name='idFilial'], select[name='idFilialAtiva']"
        );
        seletorFilial?.addEventListener("change", () => {
            paginaAtual = 1;
            atualizarTudo();
        });
    }

    function normalizarIdFilial(valorBruto) {
        if (!valorBruto) return "6";
        const texto = String(valorBruto).trim();
        const match = /^(\d+)/.exec(texto);
        const chave = match ? match[1] : texto;
        return MAPA_ORIGEM_PARA_ID_FILIAL[chave] || chave;
    }

    function obterFilialFiltro() {
        const seletorFilial = document.querySelector(
            "#selectFilial, #filialAtiva, #seletorFilial, select[name='idFilial'], select[name='idFilialAtiva']"
        );
        if (seletorFilial) {
            const opt = seletorFilial.options?.[seletorFilial.selectedIndex];
            const bruto = opt?.dataset?.idFilial || opt?.dataset?.filialId || seletorFilial.value || opt?.textContent;
            const id = parseInt(normalizarIdFilial(bruto), 10);
            if (Number.isFinite(id) && id > 0) return id;
        }

        const rawBody = body.dataset.idFilial || body.dataset.filialInicial || "6";
        const idBody = parseInt(normalizarIdFilial(rawBody), 10);
        return Number.isFinite(idBody) && idBody > 0 ? idBody : 6;
    }

    async function fetchJsonSeguro(url, options = {}) {
        const resp = await fetch(url, {
            ...options,
            headers: {
                ...AJAX_HEADERS,
                "Accept": "application/json",
                ...(options.headers || {})
            }
        });

        if (resp.status === 401 || resp.status === 403) {
            const errBody = await resp.json().catch(() => ({}));
            throw new Error(errBody.error || errBody.erro || "Sessão expirada ou sem permissão.");
        }

        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
            throw new Error(data.erro || data.error || `HTTP ${resp.status}`);
        }
        return data;
    }

    async function carregarOpcoes() {
        const data = await fetchJsonSeguro(`${API_GARANTIAS}?acao=opcoes`);

        etapasCache = Array.isArray(data.etapas) ? data.etapas : [];
        planejamentosCache = Array.isArray(data.planejamentos) ? data.planejamentos : [];
        slasCache = Array.isArray(data.slas) && data.slas.length ? data.slas : [...SLA_FALLBACK];

        const filtroEtapa = document.getElementById("filtroEtapa");
        const garEtapa = document.getElementById("garEtapa");
        const garPlanejamento = document.getElementById("garPlanejamento");

        if (filtroEtapa) {
            filtroEtapa.innerHTML = `<option value="">Todas as etapas</option>` + etapasCache
                .map((e) => `<option value="${e.id}">${escapeHtml(e.descricao)}</option>`)
                .join("");
        }

        if (garEtapa) {
            garEtapa.innerHTML = `<option value="">Selecione...</option>` + etapasCache
                .map((e) => `<option value="${e.id}" data-finalizadora="${Boolean(e.finalizadora)}">${escapeHtml(e.descricao)}</option>`)
                .join("");
        }

        if (garPlanejamento) {
            garPlanejamento.innerHTML = `<option value="">Selecione...</option>` + planejamentosCache
                .map((p) => `<option value="${p.id}" title="${escapeHtml(p.descricao || "")}">${escapeHtml(p.sigla)} — ${escapeHtml(p.descricao || "")}</option>`)
                .join("");
        }

        popularSelectSla(slasCache);
    }

    function popularSelectSla(listaSlas) {
        const garSla = document.getElementById("garSla");
        if (!garSla) return;

        const valorAtual = garSla.value;
        const optionsHtml = listaSlas.map((s) => {
            const codigo = s.codigo || "";
            const desc = s.descricao || formatarSla(codigo);
            const cor = s.corHex || s.cor_hex || "";
            const textColor = codigo === "SEM_DATA" ? "#212529" : "#ffffff";
            const styleAttr = cor ? `style="background-color:${escapeHtml(cor)};color:${textColor};font-weight:600;"` : "";
            return `<option value="${escapeHtml(codigo)}" data-cor="${escapeHtml(cor)}" ${styleAttr}>${escapeHtml(desc)}</option>`;
        }).join("");

        garSla.innerHTML = `<option value="">Automático (pela data/etapa)</option>` + optionsHtml;
        if (valorAtual) garSla.value = valorAtual;
        aplicarCorSelectSla();
    }

    function aplicarCorSelectSla() {
        const select = document.getElementById("garSla");
        if (!select) return;

        select.classList.remove(
            "sla-select-urgente",
            "sla-select-recusado",
            "sla-select-sem-data",
            "sla-select-concluido",
            "sla-select-no-prazo"
        );
        select.style.backgroundColor = "";
        select.style.color = "";
        select.style.borderColor = "";
        select.style.fontWeight = "";

        const codigo = select.value;
        if (!codigo) return;

        const opt = select.options?.[select.selectedIndex];
        const cfg = slasCache.find((s) => s.codigo === codigo);
        const cor = opt?.dataset?.cor || cfg?.corHex || cfg?.cor_hex || "";

        if (cor) {
            select.style.backgroundColor = cor;
            select.style.borderColor = cor;
            select.style.color = codigo === "SEM_DATA" ? "#212529" : "#ffffff";
            select.style.fontWeight = "600";
            return;
        }

        if (codigo === "URGENTE_15") select.classList.add("sla-select-urgente");
        else if (codigo === "RECUSADO") select.classList.add("sla-select-recusado");
        else if (codigo === "SEM_DATA") select.classList.add("sla-select-sem-data");
        else if (codigo === "CONCLUIDO") select.classList.add("sla-select-concluido");
        else select.classList.add("sla-select-no-prazo");
    }

    function isBloqueado(g) {
        const codEtapa = String(g?.etapa?.codigo || "").toUpperCase();
        const sit = String(g?.situacaoRegistro || "").toUpperCase();
        return codEtapa === "CONCLUIDO" || codEtapa === "RECUSADO" || sit === "CANCELADO";
    }

    function slaEfetivo(registro) {
        return registro?.slaStatus || registro?.codigoSla || "SEM_DATA";
    }

    function contarAtivos(lista) {
        return Math.max(0, (lista || []).filter((r) => !isBloqueado(r)).length);
    }

    async function atualizarTudo() {
        await Promise.all([carregarRegistros(), carregarContadores()]);
    }

    async function carregarContadores() {
        const idFilial = obterFilialFiltro();
        let data;
        try {
            data = await fetchJsonSeguro(`${API_GARANTIAS}?acao=contadores&idFilial=${encodeURIComponent(idFilial)}`);
        } catch {
            return;
        }

        const urg = Number(data.urgente15 || 0);
        const sem = Number(data.semData || 0);
        const conc = Number(data.concluidos || 0);
        const rec = Number(data.recusados || 0);
        const totalAlertas = Number(data.totalAlertas ?? (urg + sem));

        const elUrg = document.getElementById("kpiUrgente15");
        const elSem = document.getElementById("kpiSemData");
        const elConc = document.getElementById("kpiConcluidos");
        const elRec = document.getElementById("kpiRecusados");
        const elAtivos = document.getElementById("kpiAtivos");

        if (elUrg) elUrg.textContent = String(urg);
        if (elSem) elSem.textContent = String(sem);
        if (elConc) elConc.textContent = String(conc);
        if (elRec) elRec.textContent = String(rec);
        if (elAtivos) elAtivos.textContent = String(contarAtivos(registrosCache));

    }

    async function carregarRegistros() {
        const tbody = document.getElementById("tbodyGarantias");
        const resumo = document.getElementById("resumoTabela");
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="12" class="text-center py-4 text-muted">Carregando garantias...</td></tr>`;
        }

        const params = new URLSearchParams({
            idFilial: String(obterFilialFiltro()),
            sla: document.getElementById("filtroSla")?.value || "TODOS"
        });

        const idEtapa = document.getElementById("filtroEtapa")?.value || "";
        const busca = (document.getElementById("filtroBusca")?.value || "").trim();
        if (idEtapa) params.set("idEtapa", idEtapa);
        if (busca) params.set("busca", busca);

        try {
            const data = await fetchJsonSeguro(`${API_GARANTIAS}?${params.toString()}`);
            registrosCache = Array.isArray(data) ? data : [];

            const elAtivos = document.getElementById("kpiAtivos");
            if (elAtivos) elAtivos.textContent = String(contarAtivos(registrosCache));

            if (resumo) {
                resumo.textContent = `Mostrando ${registrosCache.length} processo(s) de garantia`;
            }

            aplicarOrdenacaoERender();
        } catch (err) {
            if (tbody) {
                tbody.innerHTML = `<tr><td colspan="12" class="text-center text-danger py-3">${escapeHtml(err.message || "Erro ao consultar.")}</td></tr>`;
            }
        }
    }

    function atualizarIndicadoresOrdenacao() {
        document.querySelectorAll("thead th[data-sort]").forEach((th) => {
            const ativo = th.dataset.sort === sortCampo;
            th.classList.toggle("is-sorted", ativo);
            const icon = th.querySelector("i");
            if (!icon) return;
            icon.className = ativo
                ? (sortDirecao === "asc" ? "bi bi-sort-up" : "bi bi-sort-down")
                : "bi bi-arrow-down-up";
        });
    }

    function valorOrdenacao(g, campo) {
        switch (campo) {
            case "id": return Number(g?.id || 0);
            case "planejamento": return String(g?.planejamento?.sigla || "").toLowerCase();
            case "fornecedor": return String(g?.fornecedor || "").toLowerCase();
            case "cliente": return String(g?.cliente || "").toLowerCase();
            case "nfTicket": return String(g?.nfTicket || "").toLowerCase();
            case "etapa": return String(g?.etapa?.descricao || g?.etapaAtual || "").toLowerCase();
            case "statusAtual": return String(g?.statusAtual || "").toLowerCase();
            case "ultimaAtualizacao": return String(g?.ultimaAtualizacao || "");
            case "diasSemAtualizacao": return g?.diasSemAtualizacao != null ? Number(g.diasSemAtualizacao) : -1;
            case "sla": {
                const code = slaEfetivo(g);
                const cfg = slasCache.find((s) => s.codigo === code);
                return String(cfg?.descricao || formatarSla(code)).toLowerCase();
            }
            case "responsavel": return String(g?.responsavel || "").toLowerCase();
            default: return "";
        }
    }

    function ordenarRegistros(lista) {
        const fator = sortDirecao === "asc" ? 1 : -1;
        return [...lista].sort((a, b) => {
            const va = valorOrdenacao(a, sortCampo);
            const vb = valorOrdenacao(b, sortCampo);
            if (typeof va === "number" && typeof vb === "number") {
                return (va - vb) * fator;
            }
            return String(va).localeCompare(String(vb), "pt-BR", { numeric: true }) * fator;
        });
    }

    function aplicarOrdenacaoERender() {
        registrosOrdenadosCache = ordenarRegistros(registrosCache);
        const totalPaginas = Math.max(1, Math.ceil(registrosOrdenadosCache.length / PAGE_SIZE));
        if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;
        renderPaginaTabela();
    }

    function renderPaginaTabela() {
        const tbody = document.getElementById("tbodyGarantias");
        if (!tbody) return;

        const total = registrosOrdenadosCache.length;
        const totalPaginas = Math.max(1, Math.ceil(total / PAGE_SIZE));
        const inicio = (paginaAtual - 1) * PAGE_SIZE;
        const pagina = registrosOrdenadosCache.slice(inicio, inicio + PAGE_SIZE);

        const infoEl = document.getElementById("ctrlPaginacaoInfo");
        const btnAnt = document.getElementById("btnCtrlPagAnterior");
        const btnProx = document.getElementById("btnCtrlPagProxima");

        if (infoEl) {
            infoEl.textContent = total
                ? `Página ${paginaAtual} de ${totalPaginas} (${inicio + 1}–${Math.min(inicio + pagina.length, total)} de ${total})`
                : "Página 0 de 0";
        }
        if (btnAnt) btnAnt.disabled = paginaAtual <= 1 || total === 0;
        if (btnProx) btnProx.disabled = paginaAtual >= totalPaginas || total === 0;

        if (!pagina.length) {
            tbody.innerHTML = `<tr><td colspan="12" class="text-center py-4 text-muted">Nenhum processo encontrado para os filtros selecionados.</td></tr>`;
            return;
        }

        tbody.innerHTML = pagina.map((g) => {
            const planSigla = g.planejamento?.sigla || "-";
            const planDesc = g.planejamento?.descricao || "";
            const planTitulo = planDesc ? `${planSigla} — ${planDesc}` : planSigla;
            const fornecedorTxt = g.fornecedor || "-";
            const clienteTxt = g.cliente || "-";
            const nfTxt = g.nfTicket || "-";
            const etapaTxt = g.etapa?.descricao || g.etapaAtual || "-";
            const statusTxt = g.statusAtual || "-";
            const respTxt = g.responsavel || "-";
            const slaCode = slaEfetivo(g);
            const cfgSla = slasCache.find((s) => s.codigo === slaCode);
            const slaLabel = cfgSla?.descricao || formatarSla(slaCode);
            const corHex = cfgSla?.corHex || cfgSla?.cor_hex || "";
            const corTexto = slaCode === "SEM_DATA" ? "#212529" : "#ffffff";
            const badgeHtml = corHex
                ? `<span class="badge" style="background-color:${escapeHtml(corHex)};color:${corTexto};" title="${escapeHtml(slaLabel)}">${escapeHtml(slaLabel)}</span>`
                : `<span class="sla-badge sla-${escapeHtml(slaCode)}" title="${escapeHtml(slaLabel)}">${escapeHtml(slaLabel)}</span>`;
            const dataAtualizacaoTxt = formatarDataBR(g.ultimaAtualizacao);
            const diasTxt = g.diasSemAtualizacao != null ? `${g.diasSemAtualizacao}d` : "-";
            const bloqueado = isBloqueado(g);
            const cancelado = g.situacaoRegistro === "CANCELADO";

            return `
                <tr class="${cancelado ? "table-secondary text-muted" : ""}">
                    <td title="Processo #${g.id}">#${g.id}</td>
                    <td><span class="badge-plan" title="${escapeHtml(planTitulo)}">${escapeHtml(planSigla)}</span></td>
                    <td class="fw-semibold gar-cell-truncate" title="${escapeHtml(fornecedorTxt)}">${escapeHtml(fornecedorTxt)}</td>
                    <td class="gar-cell-truncate" title="${escapeHtml(clienteTxt)}">${escapeHtml(clienteTxt)}</td>
                    <td class="gar-cell-truncate" title="${escapeHtml(nfTxt)}">${escapeHtml(nfTxt)}</td>
                    <td class="gar-cell-truncate" title="${escapeHtml(etapaTxt)}">${escapeHtml(etapaTxt)}</td>
                    <td class="gar-cell-truncate" style="max-width: 220px;" title="${escapeHtml(statusTxt)}">${escapeHtml(statusTxt)}</td>
                    <td title="${escapeHtml(dataAtualizacaoTxt)}">${escapeHtml(dataAtualizacaoTxt)}</td>
                    <td title="${escapeHtml(diasTxt)}">${escapeHtml(diasTxt)}</td>
                    <td>${badgeHtml}</td>
                    <td class="gar-cell-truncate" title="${escapeHtml(respTxt)}">${escapeHtml(respTxt)}</td>
                    <td class="text-end text-nowrap">
                        <button type="button" class="btn btn-outline-secondary btn-sm" data-acao="historico" data-id="${g.id}" title="Histórico">
                            <i class="bi bi-clock-history"></i>
                        </button>
                        ${!bloqueado ? `
                            <button type="button" class="btn btn-outline-primary btn-sm" data-acao="editar" data-id="${g.id}" title="Editar">
                                <i class="bi bi-pencil"></i>
                            </button>
                            <button type="button" class="btn btn-outline-success btn-sm" data-acao="concluir" data-id="${g.id}" title="Concluir">
                                <i class="bi bi-check-lg"></i>
                            </button>
                            <button type="button" class="btn btn-outline-danger btn-sm" data-acao="excluir" data-id="${g.id}" title="Cancelar processo">
                                <i class="bi bi-trash"></i>
                            </button>
                        ` : ""}
                    </td>
                </tr>
            `;
        }).join("");
    }

    function abrirModalNova() {
        const form = document.getElementById("formGarantia");
        form?.reset();

        document.getElementById("garId").value = "";
        document.getElementById("garAcao").value = "criar";
        document.getElementById("modalGarantiaTitulo").textContent = "Nova Garantia";
        document.getElementById("garUltimaAtualizacao").value = hojeISO();

        const garSla = document.getElementById("garSla");
        if (garSla) garSla.value = "";
        aplicarCorSelectSla();

        const respInput = document.getElementById("garResponsavel");
        if (respInput && USUARIO_LOGADO) respInput.value = USUARIO_LOGADO;

        const elModal = document.getElementById("modalGarantia");
        if (elModal && window.bootstrap?.Modal) {
            modalGarantiaInstance = bootstrap.Modal.getOrCreateInstance(elModal);
            modalGarantiaInstance.show();
        }
    }

    function abrirModalEditar(g) {
        if (isBloqueado(g)) {
            alert("Processos concluídos, recusados ou cancelados não podem ser alterados.");
            return;
        }

        const form = document.getElementById("formGarantia");
        form?.reset();

        document.getElementById("garId").value = g.id;
        document.getElementById("garAcao").value = "editar";
        document.getElementById("modalGarantiaTitulo").textContent = `Editar Garantia #${g.id}`;

        document.getElementById("garPlanejamento").value = g.idPlanejamento || "";
        document.getElementById("garEtapa").value = g.idEtapa || "";
        document.getElementById("garNumeroRef").value = g.numeroRef ?? "";
        document.getElementById("garFornecedor").value = g.fornecedor || "";
        document.getElementById("garCliente").value = g.cliente || "";
        document.getElementById("garNfTicket").value = g.nfTicket || "";

        const garSla = document.getElementById("garSla");
        if (garSla) garSla.value = g.codigoSla || "";
        aplicarCorSelectSla();

        document.getElementById("garDataEntrega").value = g.dataEntrega || "";
        document.getElementById("garUltimaAtualizacao").value = g.ultimaAtualizacao || "";
        document.getElementById("garResponsavel").value = g.responsavel || USUARIO_LOGADO || "";
        document.getElementById("garProximaAcao").value = g.proximaAcao || "";
        document.getElementById("garTipoEncerramento").value = g.tipoEncerramento || "";
        document.getElementById("garStatusAtual").value = g.statusAtual || "";
        document.getElementById("garObservacaoFixa").value = g.observacaoFixa || "";

        const elModal = document.getElementById("modalGarantia");
        if (elModal && window.bootstrap?.Modal) {
            modalGarantiaInstance = bootstrap.Modal.getOrCreateInstance(elModal);
            modalGarantiaInstance.show();
        }
    }

    function fecharModalGarantia() {
        if (document.activeElement && document.getElementById("modalGarantia")?.contains(document.activeElement)) {
            document.activeElement.blur();
        }
        modalGarantiaInstance?.hide();
    }

    async function salvarGarantia(event) {
        event.preventDefault();
        const form = event.currentTarget;

        const idPlanejamento = document.getElementById("garPlanejamento").value;
        const idEtapa = document.getElementById("garEtapa").value;
        const fornecedor = document.getElementById("garFornecedor").value.trim();
        const nfTicket = document.getElementById("garNfTicket").value.trim();

        if (!idPlanejamento || !idEtapa || !fornecedor || !nfTicket) {
            alert("Preencha Planejamento, Etapa Atual, Fornecedor e NF / Ticket.");
            return;
        }

        const params = new URLSearchParams(new FormData(form));
        params.set("idFilial", String(obterFilialFiltro()));

        try {
            const data = await fetchJsonSeguro(API_GARANTIAS, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
                body: params.toString()
            });
            if (!data.ok) {
                alert(data.erro || "Falha ao salvar garantia.");
                return;
            }
            fecharModalGarantia();
            await atualizarTudo();
        } catch (err) {
            alert(err.message || "Falha ao salvar garantia.");
        }
    }

    async function onTabelaClick(event) {
        const btn = event.target.closest("button[data-acao]");
        if (!btn) return;

        const acao = btn.dataset.acao;
        const id = Number(btn.dataset.id);
        const registro = registrosCache.find((r) => Number(r.id) === id);

        if (acao === "editar" && registro) {
            abrirModalEditar(registro);
            return;
        }

        if (acao === "historico") {
            await abrirHistorico(id, registro);
            return;
        }

        if (acao === "concluir") {
            if (!confirm(`Confirmar conclusão da garantia #${id}?`)) return;
            await postAcao({ acao: "concluir", idGarantia: String(id), idFilial: String(obterFilialFiltro()) });
            return;
        }

        if (acao === "excluir") {
            if (!confirm(`Cancelar o processo de garantia #${id}? O histórico será preservado.`)) return;
            await postAcao({ acao: "excluir", idGarantia: String(id), idFilial: String(obterFilialFiltro()) });
        }
    }

    async function postAcao(payload) {
        try {
            const data = await fetchJsonSeguro(API_GARANTIAS, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
                body: new URLSearchParams(payload).toString()
            });
            if (!data.ok) {
                alert(data.erro || "Operação não concluída.");
                return;
            }
            await atualizarTudo();
        } catch (err) {
            alert(err.message || "Operação não concluída.");
        }
    }

    async function abrirHistorico(idGarantia, registro) {
        const container = document.getElementById("listaHistoricoGarantia");
        document.getElementById("modalHistoricoTitulo").textContent =
            `Histórico — Garantia #${idGarantia} (${registro?.fornecedor || ""})`;
        container.innerHTML = `<div class="text-muted small">Carregando histórico...</div>`;

        const elModal = document.getElementById("modalHistorico");
        if (elModal && window.bootstrap?.Modal) {
            modalHistoricoInstance = bootstrap.Modal.getOrCreateInstance(elModal);
            modalHistoricoInstance.show();
        }

        try {
            const lista = await fetchJsonSeguro(`${API_GARANTIAS}?acao=historico&idGarantia=${encodeURIComponent(idGarantia)}`);
            if (!Array.isArray(lista) || !lista.length) {
                container.innerHTML = `<div class="text-muted small">Nenhuma cobrança registrada até o momento.</div>`;
                return;
            }

            container.innerHTML = lista.map((h) => `
                <div class="gar-historico-item">
                    <div class="gar-historico-meta">
                        <strong>${escapeHtml(h.responsavel || "SISTEMA")}</strong> • ${escapeHtml(h.dataEvento || "")}
                    </div>
                    <div>${escapeHtml(h.descricaoCobranca || "")}</div>
                </div>
            `).join("");
        } catch (err) {
            container.innerHTML = `<div class="text-danger small">${escapeHtml(err.message || "Erro ao carregar histórico.")}</div>`;
        }
    }

    function limparFiltros() {
        const elEtapa = document.getElementById("filtroEtapa");
        const elSla = document.getElementById("filtroSla");
        const elBusca = document.getElementById("filtroBusca");
        if (elEtapa) elEtapa.value = "";
        if (elSla) elSla.value = "TODOS";
        if (elBusca) elBusca.value = "";
        paginaAtual = 1;
        atualizarTudo();
    }

    function formatarSla(code) {
        switch (code) {
            case "URGENTE_15": return "Urgente +15 dias";
            case "RECUSADO": return "Recusado / Cancelado";
            case "SEM_DATA": return "Sem data";
            case "CONCLUIDO": return "Concluído";
            default: return "No prazo";
        }
    }

    function formatarDataBR(iso) {
        if (!iso || typeof iso !== "string") return "-";
        const partes = iso.slice(0, 10).split("-");
        return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : iso;
    }

    function hojeISO() {
        const d = new Date();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${d.getFullYear()}-${m}-${day}`;
    }

    function escapeHtml(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }
})();
(() => {
    const body = document.body;
    const CTX = body.dataset.appContextPath || body.dataset.ctx || "";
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

    const STORAGE_KEY_FILIAL = "nexacore_garantias_id_filial";
    const PAGE_SIZE = 15;

    let registrosCache = [];
    let ultimosFiltrados = [];
    let ultimoIdFilialValido = null;
    let modalHistoricoInstance = null;
    let chartSla = null;
    let chartEtapas = null;
    let chartAging = null;

    let sortCampo = "id";
    let sortDirecao = "desc"; // "asc" | "desc"
    let paginaAtual = 1;

    document.addEventListener("DOMContentLoaded", async () => {
        const elHistorico = document.getElementById("modalHistorico");
        if (window.bootstrap?.Modal && elHistorico) {
            modalHistoricoInstance = bootstrap.Modal.getOrCreateInstance(elHistorico);
        }

        bindEventos();
        atualizarIndicadoresOrdenacao();
        await carregarDashboard();
    });

    function bindEventos() {
        document.getElementById("btnAtualizarDashboard")?.addEventListener("click", carregarDashboard);

        document.getElementById("dashFiltroSla")?.addEventListener("change", () => {
            paginaAtual = 1;
            aplicarFiltrosTabelaRecente();
        });

        document.getElementById("dashBusca")?.addEventListener("input", () => {
            paginaAtual = 1;
            aplicarFiltrosTabelaRecente();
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
                aplicarFiltrosTabelaRecente();
            });
        });

        document.getElementById("btnDashPagAnterior")?.addEventListener("click", () => {
            if (paginaAtual > 1) {
                paginaAtual -= 1;
                renderPaginaTabelaRecente();
            }
        });

        document.getElementById("btnDashPagProxima")?.addEventListener("click", () => {
            const totalPaginas = Math.max(1, Math.ceil(ultimosFiltrados.length / PAGE_SIZE));
            if (paginaAtual < totalPaginas) {
                paginaAtual += 1;
                renderPaginaTabelaRecente();
            }
        });

        document.querySelectorAll(".gar-kpi-card[data-sla-filter]").forEach((card) => {
            card.addEventListener("click", () => {
                const sla = card.dataset.slaFilter || "TODOS";
                const idFilial = obterFilialFiltro();
                const params = new URLSearchParams({ sla, idFilial: String(idFilial) });
                window.location.href = `${CTX}/GarantiaServlet?${params.toString()}`;
            });
        });

        document.getElementById("tbodyAndamentoRecente")?.addEventListener("click", async (e) => {
            const btn = e.target.closest("button[data-acao='historico']");
            if (!btn) return;
            const id = Number(btn.dataset.id);
            const registro = registrosCache.find((r) => Number(r.id) === id);
            await abrirHistorico(id, registro);
        });
		
		document.getElementById("tbodyAlertasCriticos")?.addEventListener("click", async (e) => {
            const btn = e.target.closest("button[data-acao='historico']");
            if (!btn) return;
            const id = Number(btn.dataset.id);
            const registro = registrosCache.find((r) => Number(r.id) === id);
            await abrirHistorico(id, registro);
        });

        const seletorFilial = document.querySelector(
            "#selectFilial, #filialAtiva, #seletorFilial, select[name='idFilial'], select[name='idFilialAtiva']"
        );
        seletorFilial?.addEventListener("change", () => {
            const novoId = lerFilialDoSeletor(seletorFilial);
            if (novoId) {
                salvarFilialStorage(novoId);
                body.dataset.idFilial = String(novoId);
            }
            paginaAtual = 1;
            carregarDashboard();
        });
    }

    function normalizarIdFilial(valorBruto) {
        if (valorBruto == null) return null;
        const texto = String(valorBruto).trim();
        if (!texto) return null;
        const match = /^(\d+)/.exec(texto);
        const chave = match ? match[1] : texto;
        return MAPA_ORIGEM_PARA_ID_FILIAL[chave] || chave;
    }

    function parseIdValido(valor) {
        const norm = normalizarIdFilial(valor);
        if (!norm) return null;
        const id = parseInt(norm, 10);
        return Number.isFinite(id) && id > 0 ? id : null;
    }

    function lerFilialDoSeletor(seletorFilial) {
        if (!seletorFilial) return null;
        const opt = seletorFilial.options?.[seletorFilial.selectedIndex];
        const bruto =
            opt?.dataset?.idFilial ||
            opt?.dataset?.filialId ||
            seletorFilial.dataset?.idFilial ||
            seletorFilial.value ||
            opt?.textContent;
        return parseIdValido(bruto);
    }

    function lerFilialStorage() {
        try {
            return parseIdValido(sessionStorage.getItem(STORAGE_KEY_FILIAL));
        } catch {
            return null;
        }
    }

    function salvarFilialStorage(idFilial) {
        try {
            if (idFilial) sessionStorage.setItem(STORAGE_KEY_FILIAL, String(idFilial));
        } catch {
            // Ignora restrições de storage
        }
    }

    function obterFilialFiltro() {
        const urlParams = new URLSearchParams(window.location.search);
        const idUrl = parseIdValido(urlParams.get("idFilial"));
        if (idUrl) return idUrl;

        const seletorFilial = document.querySelector(
            "#selectFilial, #filialAtiva, #seletorFilial, select[name='idFilial'], select[name='idFilialAtiva']"
        );
        const idSeletor = lerFilialDoSeletor(seletorFilial);
        if (idSeletor) return idSeletor;

        const idBody = parseIdValido(body.dataset.idFilial || body.dataset.filialInicial);
        if (idBody) return idBody;

		if (ultimoIdFilialValido) return ultimoIdFilialValido;
        const idStorage = lerFilialStorage();
        if (idStorage) return idStorage;

        return null;
    }

    async function fetchJsonSeguro(url) {
        const resp = await fetch(url, {
            cache: "no-store",
            headers: { ...AJAX_HEADERS, "Accept": "application/json" }
        });
        if (resp.status === 401 || resp.status === 403) {
            const err = await resp.json().catch(() => ({}));
            throw new Error(err.erro || err.error || "Sessão expirada ou sem permissão.");
        }
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data.erro || data.error || `HTTP ${resp.status}`);
        return data;
    }

    function isBloqueado(g) {
        const codEtapa = String(g?.etapa?.codigo || "").toUpperCase();
        const sit = String(g?.situacaoRegistro || "").toUpperCase();
        return codEtapa === "CONCLUIDO" || codEtapa === "RECUSADO" || sit === "CANCELADO";
    }

    function isRecusadoOuCancelado(g) {
        const sla = slaEfetivo(g);
        const sit = String(g?.situacaoRegistro || "").toUpperCase();
        return sla === "RECUSADO" || sit === "CANCELADO";
    }

    function slaEfetivo(g) {
        return g?.slaStatus || g?.codigoSla || "SEM_DATA";
    }

    async function carregarDashboard() {
        const idFilial = obterFilialFiltro();
        const resumoEl = document.getElementById("dashResumoTotal");
        if (resumoEl) resumoEl.textContent = "Atualizando...";

        try {
            const [lista, contadores] = await Promise.all([
                fetchJsonSeguro(`${API_GARANTIAS}?idFilial=${encodeURIComponent(idFilial)}&sla=TODOS`),
                fetchJsonSeguro(`${API_GARANTIAS}?acao=contadores&idFilial=${encodeURIComponent(idFilial)}`).catch(() => null)
            ]);

            registrosCache = Array.isArray(lista) ? lista : [];
            ultimoIdFilialValido = idFilial;
            salvarFilialStorage(idFilial);

            renderKpis(registrosCache, contadores);
            renderGraficos(registrosCache);
            renderResumoPlanejamento(registrosCache);
            renderTopFornecedores(registrosCache);
			renderTopClientes(registrosCache);
			renderAlertasCriticos(registrosCache);
            aplicarFiltrosTabelaRecente();
        } catch (err) {
            console.error("Erro ao carregar dashboard de garantias:", err);
            if (resumoEl) resumoEl.textContent = `Falha ao carregar dados (Filial ${idFilial})`;
            const tbody = document.getElementById("tbodyAndamentoRecente");
            if (tbody) {
                tbody.innerHTML = `<tr><td colspan="11" class="text-center text-danger py-4">${escapeHtml(err.message)}</td></tr>`;
            }
			const tbodyClientes = document.getElementById("tbodyTopClientes");
	            if (tbodyClientes) {
	                tbodyClientes.innerHTML = `<tr><td colspan="5" class="text-center py-3 text-muted">Nenhum cliente informado nesta filial.</td></tr>`;
			}
			const tbodyAlertas = document.getElementById("tbodyAlertasCriticos");
	            if (tbodyAlertas) {
	                tbodyAlertas.innerHTML = `<tr><td colspan="5" class="text-center py-3 text-muted">Sem alertas críticos nesta filial.</td></tr>`;
	            }
	            const badgeAlertas = document.getElementById("badgeAlertasCriticos");
	            if (badgeAlertas) badgeAlertas.textContent = "0";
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
            case "nfTicket": return String(g?.nfTicket || "").toLowerCase();
            case "etapa": return String(g?.etapa?.descricao || g?.etapaAtual || "").toLowerCase();
            case "ultimaAtualizacao": return String(g?.ultimaAtualizacao || "");
            case "dataEntrega": return String(g?.dataEntrega || g?.dataRecebimento || "");
            case "diasSemAtualizacao": return g?.diasSemAtualizacao != null ? Number(g.diasSemAtualizacao) : -1;
            case "sla": return String(formatarSla(slaEfetivo(g))).toLowerCase();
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

    function aplicarFiltrosTabelaRecente() {
        const slaFiltro = document.getElementById("dashFiltroSla")?.value || "TODOS";
        const termo = (document.getElementById("dashBusca")?.value || "").trim().toLowerCase();

        const filtrados = registrosCache.filter((g) => {
            if (slaFiltro === "ATIVOS" && isBloqueado(g)) return false;
            if (slaFiltro === "RECUSADO" && !isRecusadoOuCancelado(g)) return false;
            if (slaFiltro !== "TODOS" && slaFiltro !== "ATIVOS" && slaFiltro !== "RECUSADO") {
                if (slaEfetivo(g) !== slaFiltro) return false;
            }

            if (!termo) return true;
            const alvo = [
                g?.id,
                g?.planejamento?.sigla,
                g?.planejamento?.descricao,
                g?.fornecedor,
                g?.cliente,
                g?.nfTicket,
                g?.etapa?.descricao,
                g?.etapaAtual,
                g?.responsavel
            ].filter(Boolean).join(" ").toLowerCase();

            return alvo.includes(termo);
        });

        ultimosFiltrados = ordenarRegistros(filtrados);
        const totalPaginas = Math.max(1, Math.ceil(ultimosFiltrados.length / PAGE_SIZE));
        if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;

        renderPaginaTabelaRecente();

        const resumoEl = document.getElementById("dashResumoTotal");
        if (resumoEl) {
            const idAtual = ultimoIdFilialValido ?? obterFilialFiltro();
            resumoEl.textContent =
                `Mostrando ${ultimosFiltrados.length} de ${registrosCache.length} processo(s) • Filtro SLA: ${slaFiltro} (ID ${idAtual})`;
        }
    }

    function renderKpis(lista, contadores) {
        const ativosLocal = lista.filter((r) => !isBloqueado(r)).length;
        const urgLocal = lista.filter((r) => slaEfetivo(r) === "URGENTE_15").length;
        const semLocal = lista.filter((r) => slaEfetivo(r) === "SEM_DATA").length;
        const concLocal = lista.filter((r) => slaEfetivo(r) === "CONCLUIDO").length;
        const recLocal = lista.filter((r) => isRecusadoOuCancelado(r)).length;

        setTexto("dashKpiAtivos", ativosLocal);
        setTexto("dashKpiUrgente15", contadores?.urgente15 ?? urgLocal);
        setTexto("dashKpiSemData", contadores?.semData ?? semLocal);
        setTexto("dashKpiConcluidos", contadores?.concluidos ?? concLocal);
        setTexto("dashKpiRecusados", contadores?.recusados ?? recLocal);
    }

    function renderGraficos(lista) {
        if (typeof Chart === "undefined") return;

        const badgeTotal = document.getElementById("badgeTotalSla");
        if (badgeTotal) badgeTotal.textContent = `${lista.length} total`;

        const contagemSla = { NO_PRAZO: 0, URGENTE_15: 0, SEM_DATA: 0, CONCLUIDO: 0, RECUSADO: 0 };
        const contagemEtapas = new Map();
        const aging = [0, 0, 0, 0, 0]; // 0-7d, 8-14d, 15-30d, 30+d, Sem data

        for (const g of lista) {
            const sla = slaEfetivo(g);
            if (isRecusadoOuCancelado(g)) {
                contagemSla.RECUSADO += 1;
            } else if (Object.prototype.hasOwnProperty.call(contagemSla, sla)) {
                contagemSla[sla] += 1;
            } else {
                contagemSla.NO_PRAZO += 1;
            }

            const etapaNome = g?.etapa?.descricao || g?.etapaAtual || "Sem etapa";
            contagemEtapas.set(etapaNome, (contagemEtapas.get(etapaNome) || 0) + 1);

            if (!isBloqueado(g)) {
                if (g?.diasSemAtualizacao == null || sla === "SEM_DATA") {
                    aging[4] += 1;
                } else {
                    const dias = Number(g.diasSemAtualizacao);
                    if (dias <= 7) aging[0] += 1;
                    else if (dias <= 14) aging[1] += 1;
                    else if (dias <= 30) aging[2] += 1;
                    else aging[3] += 1;
                }
            }
        }

        chartSla = recriarGrafico(chartSla, "chartSla", {
            type: "doughnut",
            data: {
                labels: ["No prazo", "Urgente +15d", "Sem data", "Concluído", "Recusado / Cancelado"],
                datasets: [{
                    data: [
                        contagemSla.NO_PRAZO,
                        contagemSla.URGENTE_15,
                        contagemSla.SEM_DATA,
                        contagemSla.CONCLUIDO,
                        contagemSla.RECUSADO
                    ],
                    backgroundColor: ["#0d6efd", "#dc3545", "#ffc107", "#198754", "#6c757d"]
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } }
        });

        const etapasOrdenadas = [...contagemEtapas.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
        chartEtapas = recriarGrafico(chartEtapas, "chartEtapas", {
            type: "bar",
            data: {
                labels: etapasOrdenadas.map(([k]) => k),
                datasets: [{
                    label: "Processos",
                    data: etapasOrdenadas.map(([, v]) => v),
                    backgroundColor: "#0f172a",
                    borderRadius: 6
                }]
            },
            options: {
                indexAxis: "y",
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { x: { beginAtZero: true, ticks: { precision: 0 } } }
            }
        });

        chartAging = recriarGrafico(chartAging, "chartAging", {
            type: "bar",
            data: {
                labels: ["0–7d", "8–14d", "15–30d", "30+d", "Sem data"],
                datasets: [{
                    label: "Ativos",
                    data: aging,
                    backgroundColor: ["#0d6efd", "#0dcaf0", "#fd7e14", "#dc3545", "#ffc107"],
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
            }
        });
    }

    function recriarGrafico(instanciaAtual, canvasId, config) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return instanciaAtual;
        instanciaAtual?.destroy();
        return new Chart(canvas.getContext("2d"), config);
    }

    function renderResumoPlanejamento(lista) {
        const container = document.getElementById("containerResumoPlanejamento");
        if (!container) return;

        const mapa = new Map();
        for (const g of lista) {
            const sigla = g?.planejamento?.sigla || "-";
            const desc = g?.planejamento?.descricao || "";
            const atual = mapa.get(sigla) || { sigla, desc, ativos: 0, total: 0 };
            atual.total += 1;
            if (!isBloqueado(g)) atual.ativos += 1;
            mapa.set(sigla, atual);
        }

        const linhas = [...mapa.values()].sort((a, b) => b.total - a.total);
        const totalGeral = lista.length || 1;
        if (!linhas.length) {
            container.innerHTML = `<div class="text-center py-3 text-muted">Sem dados.</div>`;
            return;
        }

        container.innerHTML = linhas.map((l) => {
            const pct = Math.round((l.total / totalGeral) * 100);
            return `
                <div class="mb-3">
                    <div class="d-flex justify-content-between align-items-center small mb-1">
                        <div>
                            <span class="badge-plan me-2" title="${escapeHtml(l.desc || l.sigla)}">${escapeHtml(l.sigla)}</span>
                            <span class="fw-semibold" title="${escapeHtml(l.desc)}">${escapeHtml(l.desc)}</span>
                        </div>
                        <span class="text-nowrap">
                            <strong>${l.total}</strong>
                            <span class="text-muted">(${pct}% • ${l.ativos} ativos)</span>
                        </span>
                    </div>
                    <div class="progress gar-progress">
                        <div class="progress-bar bg-primary" style="width:${pct}%"></div>
                    </div>
                </div>
            `;
        }).join("");
    }

    function renderTopFornecedores(lista) {
        const tbody = document.getElementById("tbodyTopFornecedores");
        if (!tbody) return;

        const mapa = new Map();
        for (const g of lista) {
            const nome = g?.fornecedor || "-";
            const atual = mapa.get(nome) || { nome, volume: 0, ativos: 0, concluidos: 0, recusados: 0 };
            atual.volume += 1;
            if (!isBloqueado(g)) atual.ativos += 1;
            if (slaEfetivo(g) === "CONCLUIDO") atual.concluidos += 1;
            if (isRecusadoOuCancelado(g)) atual.recusados += 1;
            mapa.set(nome, atual);
        }

        const linhas = [...mapa.values()].sort((a, b) => b.volume - a.volume).slice(0, 6);
        if (!linhas.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center py-3 text-muted">Nenhum fornecedor encontrado.</td></tr>`;
            return;
        }

        tbody.innerHTML = linhas.map((l) => {
            const taxaConc = Math.round((l.concluidos / l.volume) * 100);
            const taxaRec = Math.round((l.recusados / l.volume) * 100);
            return `
                <tr>
                    <td class="fw-semibold" title="${escapeHtml(l.nome)}">${escapeHtml(l.nome)}</td>
                    <td class="text-center"><span class="badge bg-light text-dark border">${l.volume}</span></td>
                    <td class="text-center">${l.ativos}</td>
                    <td>
                        <div class="d-flex align-items-center gap-2">
                            <div class="progress gar-progress flex-grow-1">
                                <div class="progress-bar bg-success" style="width:${taxaConc}%"></div>
                            </div>
                            <span class="small fw-semibold">${taxaConc}%</span>
                        </div>
                    </td>
                    <td>
                        <div class="d-flex align-items-center gap-2">
                            <div class="progress gar-progress flex-grow-1">
                                <div class="progress-bar bg-danger" style="width:${taxaRec}%"></div>
                            </div>
                            <span class="small fw-semibold">${taxaRec}%</span>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }
	
	function renderTopClientes(lista) {
	        const tbody = document.getElementById("tbodyTopClientes");
	        if (!tbody) return;

	        const mapa = new Map();
	        for (const g of lista) {
	            const nome = String(g?.cliente || "").trim();
	            if (!nome || nome === "-") continue;

	            const atual = mapa.get(nome) || { nome, volume: 0, ativos: 0, concluidos: 0, recusados: 0 };
	            atual.volume += 1;
	            if (!isBloqueado(g)) atual.ativos += 1;
	            if (slaEfetivo(g) === "CONCLUIDO") atual.concluidos += 1;
	            if (isRecusadoOuCancelado(g)) atual.recusados += 1;
	            mapa.set(nome, atual);
	        }

	        const linhas = [...mapa.values()].sort((a, b) => b.volume - a.volume).slice(0, 8);
	        if (!linhas.length) {
	            tbody.innerHTML = `<tr><td colspan="5" class="text-center py-3 text-muted">Nenhum cliente informado nos processos desta filial.</td></tr>`;
	            return;
	        }

        tbody.innerHTML = linhas.map((l) => {
            const taxaConc = Math.round((l.concluidos / l.volume) * 100);
            const taxaRec = Math.round((l.recusados / l.volume) * 100);
            return `
                <tr>
                    <td class="fw-semibold" title="${escapeHtml(l.nome)}">${escapeHtml(l.nome)}</td>
                    <td class="text-center"><span class="badge bg-light text-dark border">${l.volume}</span></td>
                    <td class="text-center">${l.ativos}</td>
                    <td>
                        <div class="d-flex align-items-center gap-2">
                            <div class="progress gar-progress flex-grow-1">
                                <div class="progress-bar bg-success" style="width:${taxaConc}%"></div>
                            </div>
                            <span class="small fw-semibold">${taxaConc}%</span>
                        </div>
                    </td>
                    <td>
                        <div class="d-flex align-items-center gap-2">
                            <div class="progress gar-progress flex-grow-1">
                                <div class="progress-bar bg-danger" style="width:${taxaRec}%"></div>
                            </div>
                            <span class="small fw-semibold">${taxaRec}%</span>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }
	
	function renderAlertasCriticos(lista) {
	    const tbody = document.getElementById("tbodyAlertasCriticos");
	    const badge = document.getElementById("badgeAlertasCriticos");
	    if (!tbody) return;
	
	    const criticos = (lista || [])
	        .filter((g) => !isBloqueado(g))
	        .filter((g) => {
	            const sla = slaEfetivo(g);
	            return sla === "URGENTE_15" || sla === "SEM_DATA";
	        })
	        .sort((a, b) => {
	            const da = a?.diasSemAtualizacao != null ? Number(a.diasSemAtualizacao) : 999999;
	            const db = b?.diasSemAtualizacao != null ? Number(b.diasSemAtualizacao) : 999999;
	            return db - da;
	        });
	
	    if (badge) badge.textContent = String(criticos.length);
	
	    const linhas = criticos.slice(0, 6);
	    if (!linhas.length) {
	        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-3 text-muted">Sem alertas críticos nesta filial.</td></tr>`;
	        return;
	    }
	
	    const idAtual = ultimoIdFilialValido ?? obterFilialFiltro();
	    tbody.innerHTML = linhas.map((g) => {
	        const sla = slaEfetivo(g);
	        const slaTexto = formatarSla(sla);
	        const fornecedor = g?.fornecedor || "-";
	        const cliente = g?.cliente && String(g.cliente).trim() !== "-" ? ` • ${g.cliente}` : "";
	        const dias = g?.diasSemAtualizacao != null ? `${g.diasSemAtualizacao}d` : "Sem data";
	        const urlDetalhe = `${CTX}/GarantiaServlet?idFilial=${encodeURIComponent(idAtual)}&id=${encodeURIComponent(g.id)}`;
	
	        return `
	            <tr>
	                <td class="fw-semibold text-nowrap">#${escapeHtml(g.id)}</td>
	                <td class="gar-cell-truncate" title="${escapeHtml(fornecedor + cliente)}">
	                    <span class="fw-semibold">${escapeHtml(fornecedor)}</span>
	                    <span class="text-muted small">${escapeHtml(cliente)}</span>
	                </td>
	                <td class="text-nowrap">${escapeHtml(dias)}</td>
	                <td><span class="sla-badge sla-${escapeHtml(sla)}">${escapeHtml(slaTexto)}</span></td>
	                <td class="text-end text-nowrap">
	                    <button type="button" class="btn btn-outline-secondary btn-sm" data-acao="historico" data-id="${g.id}" title="Ver histórico">
	                        <i class="bi bi-clock-history"></i>
	                    </button>
	                    <a href="${urlDetalhe}" class="btn btn-outline-primary btn-sm" title="Abrir no Controle">
	                        <i class="bi bi-box-arrow-up-right"></i>
	                    </a>
	                </td>
	            </tr>
	        `;
	    }).join("");
	    }

    function renderPaginaTabelaRecente() {
        const tbody = document.getElementById("tbodyAndamentoRecente");
        if (!tbody) return;

        const total = ultimosFiltrados.length;
        const totalPaginas = Math.max(1, Math.ceil(total / PAGE_SIZE));
        const inicio = (paginaAtual - 1) * PAGE_SIZE;
        const pagina = ultimosFiltrados.slice(inicio, inicio + PAGE_SIZE);

        const infoEl = document.getElementById("dashPaginacaoInfo");
        const btnAnt = document.getElementById("btnDashPagAnterior");
        const btnProx = document.getElementById("btnDashPagProxima");

        if (infoEl) {
            infoEl.textContent = total
                ? `Página ${paginaAtual} de ${totalPaginas} (${inicio + 1}–${Math.min(inicio + pagina.length, total)} de ${total})`
                : "Página 0 de 0";
        }
        if (btnAnt) btnAnt.disabled = paginaAtual <= 1 || total === 0;
        if (btnProx) btnProx.disabled = paginaAtual >= totalPaginas || total === 0;

        if (!pagina.length) {
            tbody.innerHTML = `<tr><td colspan="11" class="text-center py-4 text-muted">Nenhum processo encontrado.</td></tr>`;
            return;
        }

        const idAtual = ultimoIdFilialValido ?? obterFilialFiltro();
        tbody.innerHTML = pagina.map((g) => {
            const sla = slaEfetivo(g);
            const slaTexto = formatarSla(sla);
            const planSigla = g?.planejamento?.sigla || "-";
            const planTitulo = g?.planejamento?.descricao ? `${planSigla} — ${g.planejamento.descricao}` : planSigla;
            const etapaTexto = g?.etapa?.descricao || g?.etapaAtual || "-";
            const fornecedorTexto = g?.fornecedor || "-";
            const nfTexto = g?.nfTicket || "-";
            const respTexto = g?.responsavel || "-";
            const dias = g?.diasSemAtualizacao != null ? `${g.diasSemAtualizacao}d` : "-";
            const entregaAud = formatarDataBR(g?.dataEntrega || g?.dataRecebimento);
            const urlDetalhe = `${CTX}/GarantiaServlet?idFilial=${encodeURIComponent(idAtual)}&id=${encodeURIComponent(g.id)}`;

            return `
                <tr>
                    <td class="fw-semibold" title="Processo #${g.id}">#${g.id}</td>
                    <td><span class="badge-plan" title="${escapeHtml(planTitulo)}">${escapeHtml(planSigla)}</span></td>
                    <td class="fw-semibold gar-cell-truncate" title="${escapeHtml(fornecedorTexto)}">${escapeHtml(fornecedorTexto)}</td>
                    <td class="gar-cell-truncate" title="${escapeHtml(nfTexto)}">${escapeHtml(nfTexto)}</td>
                    <td class="gar-cell-truncate" title="${escapeHtml(etapaTexto)}">${escapeHtml(etapaTexto)}</td>
                    <td title="${escapeHtml(formatarDataBR(g?.ultimaAtualizacao))}">${formatarDataBR(g?.ultimaAtualizacao)}</td>
                    <td class="text-muted" title="${escapeHtml(entregaAud)}">${escapeHtml(entregaAud)}</td>
                    <td title="${escapeHtml(dias)}">${escapeHtml(dias)}</td>
                    <td><span class="sla-badge sla-${escapeHtml(sla)}" title="${escapeHtml(slaTexto)}">${escapeHtml(slaTexto)}</span></td>
                    <td class="gar-cell-truncate" title="${escapeHtml(respTexto)}">${escapeHtml(respTexto)}</td>
                    <td class="text-end text-nowrap">
                        <button type="button" class="btn btn-outline-secondary btn-sm" data-acao="historico" data-id="${g.id}" title="Ver histórico">
                            <i class="bi bi-clock-history"></i>
                        </button>
                        <a href="${urlDetalhe}" class="btn btn-outline-primary btn-sm" title="Abrir no Controle">
                            <i class="bi bi-box-arrow-up-right"></i>
                        </a>
                    </td>
                </tr>
            `;
        }).join("");
    }

    async function abrirHistorico(idGarantia, registro) {
        const container = document.getElementById("listaHistoricoGarantia");
        const titulo = document.getElementById("modalHistoricoTitulo");
        if (titulo) {
            titulo.textContent = `Histórico — Garantia #${idGarantia} (${registro?.fornecedor || ""})`;
        }
        if (container) container.innerHTML = `<div class="text-muted small">Carregando histórico...</div>`;
        modalHistoricoInstance?.show();

        try {
            const lista = await fetchJsonSeguro(`${API_GARANTIAS}?acao=historico&idGarantia=${encodeURIComponent(idGarantia)}`);
            if (!Array.isArray(lista) || !lista.length) {
                if (container) container.innerHTML = `<div class="text-muted small">Nenhuma cobrança registrada.</div>`;
                return;
            }
            if (container) {
                container.innerHTML = lista.map((h) => `
                    <div class="gar-historico-item">
                        <div class="gar-historico-meta">
                            <strong>${escapeHtml(h.responsavel || "SISTEMA")}</strong> • ${escapeHtml(h.dataEvento || "")}
                        </div>
                        <div>${escapeHtml(h.descricaoCobranca || "")}</div>
                    </div>
                `).join("");
            }
        } catch (err) {
            if (container) {
                container.innerHTML = `<div class="text-danger small">${escapeHtml(err.message)}</div>`;
            }
        }
    }

    function setTexto(id, valor) {
        const el = document.getElementById(id);
        if (el) el.textContent = String(valor ?? 0);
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
        const p = iso.slice(0, 10).split("-");
        return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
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
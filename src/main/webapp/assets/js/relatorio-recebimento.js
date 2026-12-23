(function () {
    const ctx = document.body.dataset.appContextPath || "";
    const baseUrl = `${ctx}/RelatorioRecebimentoServlet`;

    const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const num = (v) => (v === null || v === undefined || v === "" ? 0 : v);
    const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));

    function dataLocalIso(d) {
        const ano = d.getFullYear();
        const mes = String(d.getMonth() + 1).padStart(2, "0");
        const dia = String(d.getDate()).padStart(2, "0");
        return `${ano}-${mes}-${dia}`;
    }

    function mostrarAlerta(mensagem, tipo = "warning") {
        const container = document.getElementById("relAlertContainer");
        if (!container) return;
        container.innerHTML =
            `<div class="alert alert-${tipo} alert-dismissible fade show py-2 small" role="alert">` +
            `${esc(mensagem)}` +
            `<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fechar"></button>` +
            `</div>`;
    }

    function limparAlerta() {
        const container = document.getElementById("relAlertContainer");
        if (container) container.innerHTML = "";
    }

	function resolverFilialParam() {
        const el = document.getElementById("relFilial");
        const val = (el?.value || "").trim();
        if (!val || val === "ATUAL") {
            return document.body.dataset.idFilial || "";
        }
        return val;
    }
	
    function setCarregando(ativo) {
        const btn = document.getElementById("btnGerarRelatorio");
        if (btn) {
            btn.disabled = ativo;
            btn.textContent = ativo ? "Gerando..." : "Gerar";
        }
        if (ativo) {
            const f = document.getElementById("tbodyRelFiliais");
            const c = document.getElementById("tbodyRelConsolidado");
            const i = document.getElementById("tbodyRelItens");
            if (f) f.innerHTML = `<tr><td colspan="6" class="text-center py-3 text-muted">Consultando...</td></tr>`;
            if (c) c.innerHTML = `<tr><td colspan="6" class="text-center py-3 text-muted">Consultando...</td></tr>`;
            if (i) i.innerHTML = `<tr><td colspan="11" class="text-center py-3 text-muted">Consultando...</td></tr>`;
        }
    }

    function atualizarSubtitulo(data, params) {
        const sub = document.getElementById("relMetaSubtitulo");
        if (!sub) return;
        const meta = data.meta || {};
        const escopo = meta.escopoFilial === "TODAS" ? "Rede (todas as filiais)" : `Filial(s): ${(meta.filiaisSolicitadas || [params.get("idFilial")]).join(", ")}`;
        const ini = params.get("dataInicio") || "-";
        const fim = params.get("dataFim") || "-";
        const crit = params.get("criterioData") || "LANCAMENTO";
        sub.textContent = `${escopo} • Período: ${ini} a ${fim} • Critério: ${crit}`;
    }

    function renderFiliais(filiais) {
        const tbody = document.getElementById("tbodyRelFiliais");
        if (!tbody) return;
        tbody.innerHTML = filiais.length
            ? filiais.map((f) =>
                `<tr>` +
                `<td class="fw-semibold">${esc(f.codigoOrigem || f.idFilial)} - ${esc(f.sigla || "")}</td>` +
                `<td class="text-center">${num(f.qtdNotas)}</td>` +
                `<td class="text-center">${num(f.qtdItens)}</td>` +
                `<td class="text-end">${moeda(f.valorAtivo)}</td>` +
                `<td class="text-center">${num(f.pendentes)}</td>` +
                `<td class="text-center text-danger">${num(f.cancelados)}</td>` +
                `</tr>`
            ).join("")
            : `<tr><td colspan="6" class="text-center py-3 text-muted">Sem dados por filial no período.</td></tr>`;
    }

    function renderConsolidado(cons) {
        const tbody = document.getElementById("tbodyRelConsolidado");
        if (!tbody) return;
        tbody.innerHTML = cons.length
            ? cons.map((c) =>
                `<tr>` +
                `<td>${esc(c.direcao)}</td>` +
                `<td>${esc(c.tipoDescricao || c.tipoCodigo)}</td>` +
                `<td title="${esc(c.planejamentoDescricao || "")}">${esc(c.planejamentoSigla || "-")}</td>` +
                `<td class="text-center">${num(c.qtdNotas)}</td>` +
                `<td class="text-center">${num(c.qtdItens)}</td>` +
                `<td class="text-end">${moeda(c.valorAtivo)}</td>` +
                `</tr>`
            ).join("")
            : `<tr><td colspan="6" class="text-center py-3 text-muted">Sem consolidado no período.</td></tr>`;
    }

    function renderItens(itens) {
        const countEl = document.getElementById("relDetalheCount");
        const tbody = document.getElementById("tbodyRelItens");
        if (countEl) countEl.textContent = `${itens.length} registro(s)`;
        if (!tbody) return;

        tbody.innerHTML = itens.length
            ? itens.map((it) =>
                `<tr>` +
                `<td>#${esc(it.id)}</td>` +
                `<td>${esc(it.filialSigla || it.idFilial)}</td>` +
                `<td class="rel-cell-trunc" title="${esc(it.tipoDescricao)}">${esc(it.tipoDescricao)}</td>` +
                `<td title="${esc(it.planejamentoDescricao || "")}">${esc(it.planejamentoSigla || "-")}</td>` +
                `<td class="rel-cell-trunc" title="${esc(it.parceiroNome)}">${esc(it.parceiroNome || "-")}</td>` +
                `<td>${esc(it.numeroNota || "-")}</td>` +
                `<td>${esc(it.dataLancamento || "-")}</td>` +
                `<td class="text-end">${num(it.qtdItens)}</td>` +
                `<td class="text-end fw-semibold">${moeda(it.valorTotal)}</td>` +
                `<td>${esc(it.statusDescricao || it.statusCodigo)}</td>` +
                `<td class="text-center">${num(it.qtdAnexos)}</td>` +
                `</tr>`
            ).join("")
            : `<tr><td colspan="11" class="text-center py-3 text-muted">Nenhum registro encontrado.</td></tr>`;
    }

    async function carregar() {
        limparAlerta();
        const params = new URLSearchParams({
            acao: "dados",
            idFilial: resolverFilialParam(),
            dataInicio: document.getElementById("relDataInicio")?.value || "",
            dataFim: document.getElementById("relDataFim")?.value || "",
            criterioData: document.getElementById("relCriterioData")?.value || "LANCAMENTO",
            status: document.getElementById("relStatus")?.value || "ATIVOS"
        });

        setCarregando(true);
        try {
            const resp = await fetch(`${baseUrl}?${params.toString()}`, {
                headers: { "X-Requested-With": "XMLHttpRequest" }
            });
            const rawText = await resp.text();
            let data = null;
            try {
                data = JSON.parse(rawText);
            } catch (_) {
                mostrarAlerta(`Resposta inválida do servidor (HTTP ${resp.status}).`, "danger");
                return;
            }

            if (!resp.ok || !data || !data.ok) {
                const detalhe = data?.detalhe ? ` (${data.detalhe})` : "";
                mostrarAlerta((data?.mensagem || `Falha ao consultar o relatório (HTTP ${resp.status}).`) + detalhe, "danger");
                return;
            }

            atualizarSubtitulo(data, params);

            const k = data.kpis || {};
            document.getElementById("relKpiRecebidasQtd").textContent = `${num(k.qtdRecebidas)} notas`;
            document.getElementById("relKpiRecebidasVlr").textContent = moeda(k.valorRecebidas);
            document.getElementById("relKpiEmitidasQtd").textContent = `${num(k.qtdEmitidas)} notas`;
            document.getElementById("relKpiEmitidasVlr").textContent = moeda(k.valorEmitidas);
            document.getElementById("relKpiAtivoVlr").textContent = moeda(k.valorOperacionalAtivo);
            document.getElementById("relKpiSemFoto").textContent = `Sem foto: ${num(k.qtdSemFoto)}`;
            document.getElementById("relKpiCanceladosQtd").textContent = `${num(k.qtdCancelados)} notas`;
            document.getElementById("relKpiCanceladosVlr").textContent = moeda(k.valorCancelados);

            renderFiliais(data.porFilial || []);
            renderConsolidado(data.consolidadoTipo || []);
            renderItens(data.itens || []);
        } catch (err) {
            console.error("Erro ao carregar relatório:", err);
            mostrarAlerta("Erro de comunicação ao buscar os dados do relatório.", "danger");
        } finally {
            setCarregando(false);
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        const hoje = new Date();
        const mes = String(hoje.getMonth() + 1).padStart(2, "0");
        const inicio = `${hoje.getFullYear()}-${mes}-01`;
        const fim = dataLocalIso(hoje);

        const elIni = document.getElementById("relDataInicio");
        const elFim = document.getElementById("relDataFim");
        if (elIni) elIni.value = inicio;
        if (elFim) elFim.value = fim;

        document.getElementById("btnGerarRelatorio")?.addEventListener("click", carregar);
        document.getElementById("btnImprimirRelatorio")?.addEventListener("click", () => window.print());
        carregar();
    });
})();
const ctxPath = document.body.dataset.appContextPath || "";
const idFilialAtiva = document.body.dataset.idFilial || "6";
const API_RECEBIMENTO = `${ctxPath}/api/controle-recebimento`;
const AJAX_HEADERS = { "X-Requested-With": "XMLHttpRequest" };

const formatarMoeda = (valor) =>
    Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function escapeHtml(texto) {
    return String(texto ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function escapeJsArg(texto) {
    return String(texto ?? "")
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'");
}

function atualizarResumo(dados) {
    const lista = Array.isArray(dados) ? dados : [];
    const totalValor = lista.reduce((acc, item) => acc + Number(item.valorTotal || 0), 0);
    const qtdOk = lista.filter((item) => item.statusEntrada === "OK").length;
    const qtdPendente = lista.filter((item) => item.statusEntrada === "PENDENTE").length;

    document.getElementById("resumoQtd").textContent = lista.length;
    document.getElementById("resumoValor").textContent = formatarMoeda(totalValor);
    document.getElementById("resumoOk").textContent = qtdOk;
    document.getElementById("resumoPendente").textContent = qtdPendente;
}

async function carregarRecebimentos() {
    const params = new URLSearchParams({
        idFilial: idFilialAtiva,
        tipo: document.getElementById("filtroTipo").value,
        status: document.getElementById("filtroStatus").value,
        busca: document.getElementById("filtroBusca").value.trim()
    });

    const tbody = document.getElementById("corpoTabela");
    try {
        const resp = await fetch(`${API_RECEBIMENTO}?${params.toString()}`, {
            headers: AJAX_HEADERS
        });
        const dados = await resp.json();

        if (!resp.ok) {
            throw new Error(dados.erro || `HTTP ${resp.status}`);
        }

        atualizarResumo(dados);

        if (!Array.isArray(dados) || dados.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="11" class="text-center py-4 text-muted">Nenhum registro encontrado.</td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = dados.map((item) => {
            const badgeStatus = item.statusEntrada === "OK"
                ? `<span class="badge bg-success">OK</span>`
                : `<span class="badge bg-warning text-dark">PENDENTE</span>`;

            const btnBaixa = item.statusEntrada === "PENDENTE"
                ? `<button type="button" class="btn btn-outline-success btn-sm me-1" onclick="darBaixaPendencia(${Number(item.id)})">Baixar</button>`
                : "";

            const dataRef = item.dataLancamento || item.dataRecebida || item.dataEmissao || "-";
            const notaSeguraJs = escapeJsArg(item.numeroNota);

            return `
                <tr>
                    <td class="fw-semibold">${escapeHtml(item.tipoMovimentacao || "")}</td>
                    <td>${escapeHtml(item.parceiroNome || "-")}</td>
                    <td>${escapeHtml(item.numeroNota || "-")}</td>
                    <td>${escapeHtml(item.pedidoCross || "-")}</td>
                    <td>${escapeHtml(dataRef)}</td>
                    <td class="text-end">${escapeHtml(item.qtdItens ?? 0)}</td>
                    <td class="text-end">${formatarMoeda(item.valorTotal)}</td>
                    <td>${escapeHtml(item.responsavel || "-")}</td>
                    <td>${badgeStatus}</td>
                    <td><span class="badge bg-light text-dark border">${escapeHtml(item.qtdAnexos || 0)} foto(s)</span></td>
                    <td class="text-end text-nowrap">
                        ${btnBaixa}
                        <button type="button" class="btn btn-outline-primary btn-sm" onclick="abrirModalFoto(${Number(item.id)}, '${notaSeguraJs}')">
                            <i class="bi bi-camera"></i> Foto
                        </button>
                    </td>
                </tr>
            `;
        }).join("");
    } catch (err) {
        console.error("Erro ao carregar recebimentos:", err);
        tbody.innerHTML = `
            <tr>
                <td colspan="11" class="text-center py-4 text-danger">Erro ao carregar registros.</td>
            </tr>
        `;
    }
}

function abrirModalFoto(idNota, numeroNota) {
    document.getElementById("fotoIdNota").value = idNota;
    document.getElementById("fotoNotaLabel").textContent = numeroNota || `#${idNota}`;
    document.getElementById("inputFoto").value = "";

    const preview = document.getElementById("previewFoto");
    preview.src = "";
    preview.classList.add("d-none");

    new bootstrap.Modal(document.getElementById("modalFoto")).show();
}

async function darBaixaPendencia(idNota) {
    const body = new URLSearchParams({
        acao: "baixa_pendencia",
        idNota: String(idNota)
    });

    const resp = await fetch(API_RECEBIMENTO, {
        method: "POST",
        headers: AJAX_HEADERS,
        body
    });
    const json = await resp.json();
    if (json.ok) {
        carregarRecebimentos();
    } else {
        alert(json.erro || "Não foi possível dar baixa na pendência.");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const inputFoto = document.getElementById("inputFoto");
    if (inputFoto) {
        inputFoto.addEventListener("change", (e) => {
            const file = e.target.files?.[0];
            const preview = document.getElementById("previewFoto");
            if (!file) {
                preview.classList.add("d-none");
                return;
            }
            preview.src = URL.createObjectURL(file);
            preview.classList.remove("d-none");
        });
    }

    const formNovaMov = document.getElementById("formNovaMov");
    if (formNovaMov) {
        formNovaMov.addEventListener("submit", async (e) => {
            e.preventDefault();
            const body = new URLSearchParams(new FormData(e.target));
            body.append("idFilial", idFilialAtiva);

            const resp = await fetch(API_RECEBIMENTO, {
                method: "POST",
                headers: AJAX_HEADERS,
                body
            });
            const json = await resp.json();
            if (json.ok) {
                e.target.reset();
                bootstrap.Modal.getInstance(document.getElementById("modalNovaMov")).hide();
                carregarRecebimentos();
            } else {
                alert(json.erro || "Erro ao salvar movimentação.");
            }
        });
    }

    const formFoto = document.getElementById("formFoto");
    if (formFoto) {
        formFoto.addEventListener("submit", async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            formData.append("acao", "upload_foto");

            const resp = await fetch(API_RECEBIMENTO, {
                method: "POST",
                headers: AJAX_HEADERS,
                body: formData
            });
            const json = await resp.json();
            if (json.ok) {
                bootstrap.Modal.getInstance(document.getElementById("modalFoto")).hide();
                carregarRecebimentos();
            } else {
                alert(json.erro || "Erro ao enviar foto.");
            }
        });
    }

    document.getElementById("btnFiltrar")?.addEventListener("click", carregarRecebimentos);
    document.getElementById("btnLimpar")?.addEventListener("click", () => {
        document.getElementById("filtroTipo").value = "TODOS";
        document.getElementById("filtroStatus").value = "TODOS";
        document.getElementById("filtroBusca").value = "";
        carregarRecebimentos();
    });

    carregarRecebimentos();
});
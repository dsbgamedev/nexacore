document.addEventListener("DOMContentLoaded", function () {
    console.log("Módulo de Auditoria carregado com sucesso.");
        
    // Preenche a data de hoje automaticamente se os campos estiverem vazios
    const hoje = new Date().toISOString().split('T')[0];
    const inputDataInicio = document.querySelector("input[name='dataInicio']");
    const inputDataFim = document.querySelector("input[name='dataFim']");

    if (inputDataInicio && !inputDataInicio.value) inputDataInicio.value = hoje;
    if (inputDataFim && !inputDataFim.value) inputDataFim.value = hoje;

    // Se houver parâmetros na URL, limpa a URL visualmente para mantê-la limpa
    if (window.location.search) {
        window.history.replaceState({}, document.title, window.location.pathname);
    }

    const form = document.querySelector("form[action*='AuditoriaServlet']");
    if (form) {
        form.addEventListener("submit", function (e) {
            // Seleciona todos os inputs e selects do formulário
            const inputs = form.querySelectorAll("input, select");
            inputs.forEach(input => {
                // Se o campo estiver vazio, desativa-o temporariamente para que o navegador não o envie na URL
                if (!input.value.trim()) {
                    input.disabled = true;
                }
            });
        });
    }

    // Inicializa a paginação local de 15 itens por página se houver tabela de auditoria
    inicializarPaginacionAuditoria();
});

// =========================================================
// CONTROLE DE PAGINAÇÃO (15 ITENS POR PÁGINA)
// =========================================================
let paginaAtualAuditoria = 1;
const itensPorPaginaAuditoria = 15;
let auditoriasGlobais = [];

function inicializarPaginacionAuditoria() {
    const tbody = document.querySelector("table tbody");
    if (!tbody) return;

    // Captura todas as linhas atuais da tabela para gerenciar via paginação local
    const linhas = Array.from(tbody.querySelectorAll("tr"));
    
    // Se a tabela possui apenas o estado vazio, não faz paginação
    if (linhas.length <= 1 && linhas[0]?.querySelector(".empty-state, td[colspan]")) {
        return;
    }

    auditoriasGlobais = linhas;
    renderizarTabelaAuditoriaPaginada();
}

function mudarPaginaAuditoria(pagina) {
    paginaAtualAuditoria = pagina;
    renderizarTabelaAuditoriaPaginada();
}

function renderizarTabelaAuditoriaPaginada() {
    const tbody = document.querySelector("table tbody");
    if (!tbody || auditoriasGlobais.length === 0) return;

    const totalRegistros = auditoriasGlobais.length;
    const totalPaginas = Math.ceil(totalRegistros / itensPorPaginaAuditoria);

    if (paginaAtualAuditoria > totalPaginas) paginaAtualAuditoria = totalPaginas;
    if (paginaAtualAuditoria < 1) paginaAtualAuditoria = 1;

    const inicio = (paginaAtualAuditoria - 1) * itensPorPaginaAuditoria;
    const fim = inicio + itensPorPaginaAuditoria;

    tbody.innerHTML = '';
    
    // Insere apenas o lote de 15 itens da página atual
    const itensPagina = auditoriasGlobais.slice(inicio, fim);
    itensPagina.forEach(tr => tbody.appendChild(tr));

    renderizarBarraPaginacaoAuditoria(totalRegistros);
}

function renderizarBarraPaginacaoAuditoria(totalRegistros) {
    // Procura ou cria o container de paginação abaixo da tabela
    let containerPaginacao = document.getElementById('paginacaoAuditoriaContainer');
    if (!containerPaginacao) {
        const tableResponsive = document.querySelector('.table-responsive') || document.querySelector('table').parentNode;
        containerPaginacao = document.createElement('div');
        containerPaginacao.id = 'paginacaoAuditoriaContainer';
        containerPaginacao.className = 'd-flex justify-content-between align-items-center mt-3 px-2';
        containerPaginacao.innerHTML = `
            <div id="statusPaginacaoAuditoria" class="text-muted small"></div>
            <nav aria-label="Navegação de páginas">
                <ul id="ulPaginacaoAuditoria" class="pagination pagination-sm mb-0"></ul>
            </nav>
        `;
        tableResponsive.parentNode.insertBefore(containerPaginacao, tableResponsive.nextSibling);
    }

    const totalPaginas = Math.ceil(totalRegistros / itensPorPaginaAuditoria);
    const inicioRegistro = (paginaAtualAuditoria - 1) * itensPorPaginaAuditoria + 1;
    const fimRegistro = Math.min(paginaAtualAuditoria * itensPorPaginaAuditoria, totalRegistros);

    document.getElementById('statusPaginacaoAuditoria').textContent = 
        `Mostrando ${inicioRegistro} a ${fimRegistro} de ${totalRegistros} registros`;

    const ul = document.getElementById('ulPaginacaoAuditoria');
    let html = '';

    // Botão Primeira (««)
    html += `<li class="page-item ${paginaAtualAuditoria === 1 ? 'disabled' : ''}">
                <button type="button" class="page-link" onclick="mudarPaginaAuditoria(1)">««</button>
             </li>`;

    // Botão Anterior
    html += `<li class="page-item ${paginaAtualAuditoria === 1 ? 'disabled' : ''}">
                <button type="button" class="page-link" onclick="mudarPaginaAuditoria(${paginaAtualAuditoria - 1})">Anterior</button>
             </li>`;

    // Páginas Numeradas (Janela inteligente)
    let inicioPagina = Math.max(1, paginaAtualAuditoria - 2);
    let fimPagina = Math.min(totalPaginas, paginaAtualAuditoria + 2);

    for (let i = inicioPagina; i <= fimPagina; i++) {
        const isActive = i === paginaAtualAuditoria;
        html += `<li class="page-item ${isActive ? 'active' : ''}">
                    <button type="button" class="page-link ${isActive ? 'bg-primary text-white border-primary' : ''}" onclick="mudarPaginaAuditoria(${i})">${i}</button>
                 </li>`;
    }

    // Botão Próxima
    html += `<li class="page-item ${paginaAtualAuditoria === totalPaginas ? 'disabled' : ''}">
                <button type="button" class="page-link" onclick="mudarPaginaAuditoria(${paginaAtualAuditoria + 1})">Próxima</button>
             </li>`;

    // Botão Última (»»)
    html += `<li class="page-item ${paginaAtualAuditoria === totalPaginas ? 'disabled' : ''}">
                <button type="button" class="page-link" onclick="mudarPaginaAuditoria(${totalPaginas})">»»</button>
             </li>`;

    ul.innerHTML = html;
}

/**
 * Função chamada ao clicar no botão de ver detalhes de um registro de auditoria.
 * Faz uma requisição assíncrona (fetch) para buscar os detalhes em JSON no Servlet.
 */
function verDetalhes(id) {
    const url = contextPath + '/AuditoriaServlet?acao=detalhes&id=' + id;

    fetch(url)
        .then(response => {
            if (!response.ok) {
                throw new Error("Erro ao buscar os detalhes da auditoria.");
            }
            return response.json();
        })
        .then(data => {
            document.getElementById('modalDescricao').innerText = data.descricao || 'Sem descrição informada.';
            
            try {
                let antesObj = JSON.parse(data.dadosAnteriores || '{}');
                document.getElementById('modalAntes').innerText = JSON.stringify(antesObj, null, 2);
            } catch(e) {
                document.getElementById('modalAntes').innerText = data.dadosAnteriores || 'N/A';
            }

            try {
                let depoisObj = JSON.parse(data.dadosNovos || '{}');
                document.getElementById('modalDepois').innerText = JSON.stringify(depoisObj, null, 2);
            } catch(e) {
                document.getElementById('modalDepois').innerText = data.dadosNovos || 'N/A';
            }

            const modalElement = document.getElementById('modalDetalhes');
            const modalBootstrap = new bootstrap.Modal(modalElement);
            modalBootstrap.show();
        })
        .catch(err => {
            console.error(err);
            if (typeof ModalService !== 'undefined' && ModalService.error) {
                ModalService.error("Erro", "Não foi possível carregar os detalhes do registro.");
            } else {
                alert('Não foi possível carregar os detalhes do registro.');
            }
        });
}

/**
 * Função chamada ao clicar no botão de excluir um registro de auditoria (requisição HTTP DELETE).
 */
async function excluirLog(id) {
    let confirmado = false;

    if (typeof ModalService !== 'undefined' && ModalService.confirm) {
        confirmado = await ModalService.confirm(
            "Confirmar Exclusão", 
            "Tem certeza que deseja excluir permanentemente este registro de auditoria?",
            "error"
        );
    } else {
        confirmado = confirm("Tem certeza que deseja excluir permanentemente este registro de auditoria?");
    }

    if (confirmado) {
        const url = contextPath + '/AuditoriaServlet?id=' + id;

        fetch(url, {
            method: 'DELETE'
        })
        .then(response => {
            if (response.ok) {
                if (typeof ModalService !== 'undefined' && ModalService.success) {
                    ModalService.success("Sucesso", "Registro de auditoria excluído com sucesso!").then(() => {
                        window.location.reload();
                    });
                } else {
                    alert("Registro excluído com sucesso!");
                    window.location.reload();
                }
            } else {
                throw new Error("Erro ao excluir o registro no servidor.");
            }
        })
        .catch(err => {
            console.error(err);
            if (typeof ModalService !== 'undefined' && ModalService.error) {
                ModalService.error("Erro", "Não foi possível excluir o registro.");
            } else {
                alert('Não foi possível excluir o registro.');
            }
        });
    }
}
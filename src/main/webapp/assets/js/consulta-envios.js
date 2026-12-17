let listaGlobalEnvios = [];
let paginaAtual = 1;
const itensPorPagina = 20;

document.addEventListener("DOMContentLoaded", function () {
	// Pega a data e o momento atual
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0'); // Mês atual com 2 dígitos
    const diaAtual = String(hoje.getDate()).padStart(2, '0');   // Dia atual com 2 dígitos

    // Define o primeiro dia do mês atual (ex: 2026-09-01)
    const primeiroDiaMes = `${ano}-${mes}-01`;
    // Define a data de hoje (ex: 2026-09-23)
    const dataHojeStr = `${ano}-${mes}-${diaAtual}`;
    
    const filtroDataInicio = document.getElementById("filtroDataInicio");
    const filtroDataFim = document.getElementById("filtroDataFim");

    // Preenche Data Início com o dia 01 do mês se estiver vazia
    if (filtroDataInicio && !filtroDataInicio.value) {
        filtroDataInicio.value = primeiroDiaMes;
    }

    // Preenche Data Fim com hoje se estiver vazia
    if (filtroDataFim && !filtroDataFim.value) {
        filtroDataFim.value = dataHojeStr;
    }

    // Carrega os envios respeitando o período do mês atual
    carregarEnvios();

    const inputPesquisa = document.getElementById("inputPesquisaGlobal");
    if (inputPesquisa) {
        inputPesquisa.addEventListener("input", function () {
            paginaAtual = 1; 
            filtrarEnvios(this.value);
        });
    }

    // Adiciona ouvintes para atualizar a listagem automaticamente quando mudar os filtros
    const filtroStatus = document.getElementById("filtroStatus");

    if (filtroStatus) filtroStatus.addEventListener("change", () => { paginaAtual = 1; carregarEnvios(); });
    if (filtroDataInicio) filtroDataInicio.addEventListener("change", () => { paginaAtual = 1; carregarEnvios(); });
    if (filtroDataFim) filtroDataFim.addEventListener("change", () => { paginaAtual = 1; carregarEnvios(); });
});

// Botão de Atualizar Tela
document.getElementById('btnAtualizarTela').addEventListener('click', function() {
    const icone = this.querySelector('i');
    if (icone) icone.classList.add('fa-spin');
    
    // Limpa a busca global
    const inputPesquisa = document.getElementById("inputPesquisaGlobal");
    if (inputPesquisa) {
        inputPesquisa.value = '';
    }
    
    // Reseta a paginação e busca dados do servidor
    paginaAtual = 1;
    carregarEnvios(); 
    
    setTimeout(() => {
        if (icone) icone.classList.remove('fa-spin');
    }, 1000);
});

// Listener para o botão de limpar filtros
    const btnLimpar = document.getElementById("btnLimparFiltros");
    if (btnLimpar) {
		btnLimpar.addEventListener("click", function () {
            const dataAtualObj = new Date();
            const ano = dataAtualObj.getFullYear();
            const mes = String(dataAtualObj.getMonth() + 1).padStart(2, '0');
            
            // Primeiro dia do mês atual (ex: "2026-09-01")
            const primeiroDiaMes = `${ano}-${mes}-01`;
            
            // Data de hoje para a data fim (ou se preferir manter o padrão atual)
            const hoje = dataAtualObj.toISOString().split('T')[0];

            const inputPesquisa = document.getElementById("inputPesquisaGlobal");
            const filtroStatus = document.getElementById("filtroStatus");
            const filtroDataInicio = document.getElementById("filtroDataInicio");
            const filtroDataFim = document.getElementById("filtroDataFim");

            if (inputPesquisa) inputPesquisa.value = '';
            if (filtroStatus) filtroStatus.value = 'ativos_padrao';
            if (filtroDataInicio) filtroDataInicio.value = primeiroDiaMes; // 👈 Agora usa o dia 01 do mês
            if (filtroDataFim) filtroDataFim.value = hoje;

            paginaAtual = 1;
            carregarEnvios();
        });
    }

function carregarEnvios() {
    // Coleta os valores dos filtros da interface para enviar ao backend
    const statusEl = document.getElementById("filtroStatus");
    const dataInicioEl = document.getElementById("filtroDataInicio");
    const dataFimEl = document.getElementById("filtroDataFim");

    let statusVal = statusEl ? statusEl.value : 'ativos_padrao';
    let dataInicioVal = dataInicioEl ? dataInicioEl.value : '';
    let dataFimVal = dataFimEl ? dataFimEl.value : '';

    // Monta a query string corretamente para o Servlet mapeado receber os filtros
    let url = contextPath + `/api/envios?status=${encodeURIComponent(statusVal)}&dataInicio=${encodeURIComponent(dataInicioVal)}&dataFim=${encodeURIComponent(dataFimVal)}`;
    
    console.log("Tentando carregar envios de:", url);

    fetch(url, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
    })
    .then(async response => {
        if (!response.ok) {
            let textoErro = await response.text();
            throw new Error(`Erro HTTP ${response.status}: ${textoErro}`);
        }
        return response.json();
    })
    .then(data => {
        listaGlobalEnvios = data || [];
        paginaAtual = 1;
        renderizarTabela(listaGlobalEnvios);
    })
    .catch(error => {
        console.error("Erro detalhado ao carregar envios:", error);
        
        const tbody = document.querySelector("#tabelaEnvios tbody");
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="11" class="text-center text-danger py-4"><strong>Erro ao carregar dados:</strong> ${error.message}</td></tr>`;
        }

        if (typeof ModalService !== 'undefined') {
            ModalService.error("Erro", "Erro ao carregar a lista de envios. Veja os detalhes na tabela.");
        } else {
            alert("Erro ao carregar a lista de envios: " + error.message);
        }
    });
}

// Formatar a data de AAAA-MM-DD para DD/MM/AAAA
function formatarDataBR(dataStr) {
    if (!dataStr) return '';
    let partes = dataStr.split('-');
    if (partes.length === 3) {
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return dataStr;
}

function renderizarTabela(dados) {
    const tbody = document.querySelector("#tabelaEnvios tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!dados || dados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="11" class="text-center text-muted py-4">Nenhum envio encontrado.</td></tr>';
        atualizarControlesPaginacao(0, 0, 0, 0);
        return;
    }

    // LÓGICA DE PAGINAÇÃO DE 20 EM 20
    const totalItens = dados.length;
    const totalPaginas = Math.ceil(totalItens / itensPorPagina) || 1;
    
    if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;
    if (paginaAtual < 1) paginaAtual = 1;

    const inicio = (paginaAtual - 1) * itensPorPagina;
    const fim = inicio + itensPorPagina;
    const dadosPaginados = dados.slice(inicio, fim);

    dadosPaginados.forEach(envio => {
        if (!envio) return;

        let idEnvio = envio.idEnvio || envio.id || 0;
        
        // --- MONTANDO ORIGEM E DESTINO COM CÓDIGO E SUFIXO ---
        let origemTexto = '-';
        if (envio.origemCodigo && envio.origemSufixo) {
            origemTexto = `${envio.origemCodigo} - ${envio.origemSufixo}`;
        } else if (envio.nomeOrigem) {
            origemTexto = envio.nomeOrigem;
        } else if (envio.origemId) {
            origemTexto = 'ID: ' + envio.origemId;
        }

        let destinoTexto = '-';
        if (envio.destinoCodigo && envio.destinoSufixo) {
            destinoTexto = `${envio.destinoCodigo} - ${envio.destinoSufixo}`;
        } else if (envio.nomeDestino) {
            destinoTexto = envio.nomeDestino;
        } else if (envio.destinoId) {
            destinoTexto = 'ID: ' + envio.destinoId;
        }
        // -----------------------------------------------------

        let nomeStatus = envio.statusNome || envio.status || 'Enviado';
        let corStatus = envio.statusCor || '#0d6efd'; 
        
        let badgeHtml = `<span class="badge rounded-pill px-3 py-2" style="background-color: ${corStatus}20; color: ${corStatus}; font-weight: 600;">${nomeStatus}</span>`;

        let listaProdutosEnvio = envio.produtos || envio.equipamentos || envio.itens || envio.listaEquipamentos || [];
        let qtdProdutos = listaProdutosEnvio.length;
        let textoProdutos = qtdProdutos === 1 ? "1 produto" : `${qtdProdutos} produtos`;

        // Botões de Ação
        let acoesHtml = `
            <div class="d-flex justify-content-center gap-1">
                <button class="btn btn-light btn-sm text-secondary" title="Visualizar Detalhes" onclick="visualizarEnvio(${idEnvio})">
                    <i class="fa fa-eye"></i>
                </button>
        `;

        if (envio.statusId === 1 || String(nomeStatus).toLowerCase().includes('aguardando')) {
            acoesHtml += `
                <button class="btn btn-light btn-sm text-success" title="Efetivar Envio (Colocar em Trânsito)" onclick="efetivarEnvio(${idEnvio})">
                    <i class="fa fa-truck-fast"></i>
                </button>
            `;
        }

        if (envio.statusId === 2 || String(nomeStatus).toLowerCase().includes('andamento') || String(nomeStatus).toLowerCase().includes('enviado')) {
            acoesHtml += `
                <button class="btn btn-light btn-sm text-danger" title="Cancelar Envio" onclick="cancelarEnvio(${idEnvio})">
                    <i class="fa fa-xmark"></i>
                </button>
            `;
        }
        acoesHtml += `</div>`;

        let rastreioHtml = envio.codigoRastreio && envio.codigoRastreio !== '-' 
            ? `<a href="#" class="text-decoration-none text-primary fw-semibold">${envio.codigoRastreio} <i class="fa fa-arrow-up-right-from-square small"></i></a>` 
            : '-';

        let tr = document.createElement("tr");
        tr.innerHTML = `
            <td class="ps-3 fw-bold text-dark">#${idEnvio}</td>
            <td class="text-nowrap">${formatarDataBR(envio.dataEnvio || envio.data)}</td>
            <td class="text-nowrap" title="${origemTexto}">${origemTexto}</td>
            <td class="text-nowrap" title="${destinoTexto}">${destinoTexto}</td>
            <td><span class="badge bg-light text-dark border">${textoProdutos}</span></td>
            <td class="font-monospace text-nowrap">${envio.numeroNota || envio.notaFiscal || '-'}</td>
            <td class="text-nowrap" title="${envio.transportadoraNome || envio.transportadora || '-'}">${envio.transportadoraNome || envio.transportadora || '-'}</td>
            <td class="text-nowrap">${rastreioHtml}</td>
            <td class="text-nowrap">${badgeHtml}</td>
            <td class="text-nowrap">${envio.responsavel || '-'}</td>
            <td class="text-nowrap">
                ${envio.responsavelEnvio 
                    ? `<span class="fw-semibold text-success">${envio.responsavelEnvio}</span>` 
                    : '<span class="text-muted small fst-italic">Aguardando efetivação</span>'}
            </td>
            <td class="text-center pe-3 acoes-col">${acoesHtml}</td>
        `;
        tbody.appendChild(tr);
    });

    // Atualiza os botões e texto da paginação no rodapé
    atualizarControlesPaginacao(totalItens, totalPaginas, inicio, dadosPaginados.length);
}

function atualizarControlesPaginacao(totalItens, totalPaginas, inicio, qtdAtualNaTela) {
    const infoPaginacao = document.getElementById("infoPaginacao");
    const botoesPaginacao = document.getElementById("botoesPaginacao");
    
    if (!infoPaginacao || !botoesPaginacao) return;

    if (totalItens === 0) {
        infoPaginacao.innerText = "Nenhum registro encontrado";
        botoesPaginacao.innerHTML = "";
        return;
    }

    const primeiroExibido = inicio + 1;
    const ultimoExibido = inicio + qtdAtualNaTela;
    infoPaginacao.innerText = `Mostrando de ${primeiroExibido} até ${ultimoExibido} de ${totalItens} registros`;

    let htmlPaginacao = '';
    
    // Botão Anterior
    htmlPaginacao += `
        <li class="page-item ${paginaAtual === 1 ? 'disabled' : ''}">
            <a class="page-link" href="#" onclick="mudarPagina(${paginaAtual - 1}); return false;">Anterior</a>
        </li>
    `;

    // Botões Numéricos
    for (let i = 1; i <= totalPaginas; i++) {
        htmlPaginacao += `
            <li class="page-item ${paginaAtual === i ? 'active' : ''}">
                <a class="page-link" href="#" onclick="mudarPagina(${i}); return false;">${i}</a>
            </li>
        `;
    }

    // Botão Próximo
    htmlPaginacao += `
        <li class="page-item ${paginaAtual === totalPaginas ? 'disabled' : ''}">
            <a class="page-link" href="#" onclick="mudarPagina(${paginaAtual + 1}); return false;">Próximo</a>
        </li>
    `;

    botoesPaginacao.innerHTML = htmlPaginacao;
}

function mudarPagina(novaPagina) {
    paginaAtual = novaPagina;
    const termo = document.getElementById("inputPesquisaGlobal").value;
    if (termo) {
        filtrarEnvios(termo);
    } else {
        renderizarTabela(listaGlobalEnvios);
    }
}

function filtrarEnvios(termo) {
    const termoLower = termo.toLowerCase();
    const filtrados = listaGlobalEnvios.filter(envio => {
        return (
            String(envio.idEnvio).includes(termoLower) ||
            String(envio.origemId).toLowerCase().includes(termoLower) ||
            String(envio.destinoId).toLowerCase().includes(termoLower) ||
            (envio.origemCodigo && String(envio.origemCodigo).toLowerCase().includes(termoLower)) ||
            (envio.origemSufixo && envio.origemSufixo.toLowerCase().includes(termoLower)) ||
            (envio.destinoCodigo && String(envio.destinoCodigo).toLowerCase().includes(termoLower)) ||
            (envio.destinoSufixo && envio.destinoSufixo.toLowerCase().includes(termoLower)) ||
            (envio.nomeOrigem && envio.nomeOrigem.toLowerCase().includes(termoLower)) ||
            (envio.nomeDestino && envio.nomeDestino.toLowerCase().includes(termoLower)) ||
            (envio.transportadoraNome && envio.transportadoraNome.toLowerCase().includes(termoLower)) || // 👈 Adicionado aqui
            (envio.transportadora && envio.transportadora.toLowerCase().includes(termoLower)) ||
            (envio.numeroNota && envio.numeroNota.toLowerCase().includes(termoLower)) ||
            (envio.codigoRastreio && envio.codigoRastreio.toLowerCase().includes(termoLower)) ||
            (envio.responsavel && envio.responsavel.toLowerCase().includes(termoLower)) ||
            (envio.statusNome && envio.statusNome.toLowerCase().includes(termoLower))
        );
    });
    renderizarTabela(filtrados);
}

function visualizarEnvio(idEnvio) {
    const envio = listaGlobalEnvios.find(e => e.idEnvio === idEnvio || e.id === idEnvio);
	console.log("Dados do envio selecionado:", envio); // Aperte F12 no navegador e veja se 'comprovante' aparece aqui
	
    document.getElementById("tituloModalDetalhes").innerHTML = `<i class="fa fa-info-circle me-2"></i>Detalhes do Envio #${idEnvio}`;
    
    // --- EXIBIÇÃO NO MODAL FORMATADA ---
    let origemModal = '-';
    if (envio && envio.origemCodigo && envio.origemSufixo) {
        origemModal = `${envio.origemCodigo} - ${envio.origemSufixo}`;
    } else if (envio) {
        origemModal = envio.nomeOrigem || envio.origem || '-';
    }
    document.getElementById("detalheOrigem").innerText = origemModal;

    let destinoModal = '-';
    if (envio && envio.destinoCodigo && envio.destinoSufixo) {
        destinoModal = `${envio.destinoCodigo} - ${envio.destinoSufixo}`;
    } else if (envio) {
        destinoModal = envio.nomeDestino || envio.destino || '-';
    }
    document.getElementById("detalheDestino").innerText = destinoModal;
    // -----------------------------------

    //document.getElementById("detalheTransportadora").innerText = envio ? (envio.transportadora || '-') : '-';
	document.getElementById("detalheTransportadora").innerText = envio ? (envio.transportadoraNome || envio.transportadora || '-') : '-';
	document.getElementById("detalheNota").innerText = envio ? (envio.numeroNota || envio.notaFiscal || '-') : '-';
	
	// Preenchimento dos responsáveis no modal
	document.getElementById("detalheResponsavelCriacao").innerText = envio && envio.responsavel ? envio.responsavel : '-';
	document.getElementById("detalheResponsavelEnvio").innerText = envio && envio.responsavelEnvio ? envio.responsavelEnvio : 'Aguardando efetivação';
    
    let rastreio = envio && envio.codigoRastreio && envio.codigoRastreio !== '-' ? envio.codigoRastreio : '-';
    document.getElementById("detalheRastreio").innerHTML = rastreio !== '-' ? `<a href="#" class="text-decoration-none text-primary fw-semibold">${rastreio} <i class="fa fa-arrow-up-right-from-square small"></i></a>` : '-';

    const tbodyProdutos = document.getElementById("tabelaProdutosDetalhe");
    const listaHistorico = document.getElementById("listaHistoricoEnvio");

    const modalElement = document.getElementById('modalDetalhesEnvio');
    if (modalElement) {
        const modalInstance = new bootstrap.Modal(modalElement, { backdrop: 'static', keyboard: true });
        modalInstance.show();
    }

    const produtosEmbutidos = envio ? (envio.produtos || envio.equipamentos || envio.itens || envio.listaEquipamentos) : null;

    if (produtosEmbutidos && produtosEmbutidos.length > 0) {
        preencherTabelaProdutosDetalhe(produtosEmbutidos);
    } else {
        tbodyProdutos.innerHTML = `<tr><td colspan="4" class="text-center text-muted py-3">Carregando produtos...</td></tr>`;

        fetch(`${contextPath}/api/envios/detalhes?idEnvio=${idEnvio}`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        })
        .then(response => {
            if (!response.ok) throw new Error("Erro ao buscar detalhes do envio.");
            return response.json();
        })
        .then(data => {
            const listaProdutos = data.produtos || data.equipamentos || data.itens || data.listaEquipamentos || [];
            preencherTabelaProdutosDetalhe(listaProdutos);
        })
        .catch(error => {
            console.warn("Rota de detalhes específica não encontrada.", error);
            tbodyProdutos.innerHTML = `<tr><td colspan="4" class="text-center text-danger py-3">Não foi possível carregar os itens vinculados.</td></tr>`;
        });
    }

    if (envio && envio.historico && envio.historico.length > 0) {
        listaHistorico.innerHTML = "";
        envio.historico.forEach(hist => {
            let dataHoraFormatada = hist.dataHora ? hist.dataHora.replace('T', ' ') : '-';
            let nomeStatusHist = hist.statusNome || 'Atualizado';
            let descricaoHist = hist.observacao || '';
            let corStatusHist = hist.statusCor || '#6c757d';
            
            listaHistorico.innerHTML += `
                <li class="mb-2 pb-2 border-bottom d-flex align-items-center">
                    <span class="text-muted fw-semibold me-2">${dataHoraFormatada}</span> 
                    <span class="badge me-2" style="background-color: ${corStatusHist}; color: #fff;">${nomeStatusHist}</span> 
                    <span>${descricaoHist}</span>
                </li>
            `;
        });
    } else {
        let dataFormatada = formatarDataBR(envio ? envio.dataEnvio : null) || '-';
        let nomeStatus = envio ? (envio.statusNome || 'Enviado') : 'Criado';
        let corStatusAtual = envio && envio.statusCor ? envio.statusCor : '#0d6efd';

        listaHistorico.innerHTML = `
            <li class="mb-2 pb-2 border-bottom d-flex align-items-center">
                <span class="text-muted fw-semibold me-2">${dataFormatada}</span> 
                <span class="badge me-2" style="background-color: ${corStatusAtual}; color: #fff;">${nomeStatus}</span> 
                <span>Envio ID #${idEnvio} registrado no sistema.</span>
            </li>
        `;
    }
	
	function resolverContextPathComprovante() {
	    if (typeof contextPath !== 'undefined' && typeof contextPath === 'string') {
	        return contextPath.replace(/\/+$/, '');
	    }
	    if (typeof window.APP_CONTEXT_PATH === 'string') {
	        return window.APP_CONTEXT_PATH.replace(/\/+$/, '');
	    }
	    const attr = document.body?.dataset?.appContextPath || document.body?.dataset?.contextPath;
	    if (attr !== undefined) {
	        return attr.replace(/\/+$/, '');
	    }
	    const path = window.location.pathname;
	    const match = path.match(/^\/([^\/]+)\/(?:[A-Za-z0-9_-]*Servlet|api\/|WEB-INF\/)/);
	    return match ? `/${match[1]}` : '';
	}

	function montarUrlComprovante(caminhoBruto) {
	    if (!caminhoBruto) return '';
	    const ctx = resolverContextPathComprovante();
	    const limpo = String(caminhoBruto).trim().replace(/\\/g, '/');

	    if (/^https?:\/\//i.test(limpo)) return limpo;
	    if (/^[a-zA-Z]:\//.test(limpo)) return '';

	    const semBarra = limpo.replace(/^\/+/, '');
	    if (ctx && semBarra.toLowerCase().startsWith(ctx.replace(/^\//, '').toLowerCase() + '/')) {
	        return `/${semBarra}`;
	    }
	    if (semBarra.startsWith('api/imagens/')) {
	        return `${ctx}/${semBarra}`;
	    }
	    return `${ctx}/api/imagens/${semBarra}`;
	}

    // =========================================================================
    // EXIBIÇÃO DO COMPROVANTE USANDO O SEU ImagemServlet (@WebServlet("/api/imagens/*"))
    // =========================================================================
	// =========================================================================
	// EXIBIÇÃO DO COMPROVANTE USANDO O SEU ImagemServlet (@WebServlet("/api/imagens/*"))
	// =========================================================================
	let containerComprovante = document.getElementById("containerComprovanteDetalhes");
	if (!containerComprovante) {
	    const modalBody = document.querySelector("#modalDetalhesEnvio .modal-body");
	    if (modalBody) {
	        containerComprovante = document.createElement("div");
	        containerComprovante.id = "containerComprovanteDetalhes";
	        containerComprovante.className = "mt-4 p-3 bg-light rounded border";
	        modalBody.appendChild(containerComprovante);
	    }
	}

	const caminhoBruto = envio && (envio.comprovante || envio.caminhoComprovante);
	const urlArquivo = montarUrlComprovante(caminhoBruto);

	if (urlArquivo) {
	    const extensao = caminhoBruto.split('.').pop().split('?')[0].toLowerCase();
	    const ehVideo = ['mp4', 'webm', 'ogg', 'mov'].includes(extensao);

	    let conteudoAnexo = '';
	    if (ehVideo) {
	        conteudoAnexo = `
	            <video controls class="w-100 rounded" style="max-height: 250px;">
	                <source src="${urlArquivo}" type="video/${extensao}">
	                Seu navegador não suporta a exibição de vídeos.
	            </video>
	        `;
	    } else {
	        conteudoAnexo = `
	            <div class="text-center">
	                <a href="${urlArquivo}" target="_blank" title="Clique para ampliar">
	                    <img src="${urlArquivo}" alt="Comprovante de Recebimento" class="img-fluid rounded border" style="max-height: 200px; object-fit: contain;">
	                </a>
	                <div class="small text-muted mt-1">Clique na imagem para abrir em tamanho real.</div>
	            </div>
	        `;
	    }

	    containerComprovante.innerHTML = `
	        <h6 class="fw-bold text-primary mb-2"><i class="fa fa-paperclip me-1"></i> Comprovante de Recebimento / Avaria</h6>
	        ${conteudoAnexo}
	    `;
	    containerComprovante.style.display = 'block';
	} else if (containerComprovante) {
	    containerComprovante.innerHTML = '';
	    containerComprovante.style.display = 'none';
	}
}

function preencherTabelaProdutosDetalhe(lista) {
    const tbodyProdutos = document.getElementById("tabelaProdutosDetalhe");
    if (!tbodyProdutos) return;

    if (lista && lista.length > 0) {
        tbodyProdutos.innerHTML = "";
        lista.forEach(eq => {
            let produto = eq.produtoNome || eq.nomeProduto || eq.descricaoProduto || eq.nome 
                        || (eq.produto ? (eq.produto.nome || eq.produto.descricao || eq.produto.nomeProduto) : null) 
                        || (eq.idProduto ? "Produto #" + eq.idProduto : '-');

            tbodyProdutos.innerHTML += `
                <tr>
                    <td class="ps-3 fw-bold">${eq.idSistema || '-'}</td>
                    <td>${eq.patrimonio || '-'}</td>
                    <td>${produto}</td>
                    <td>${eq.numeroSerie || eq.serie || '-'}</td>
                </tr>
            `;
        });
    } else {
        tbodyProdutos.innerHTML = `<tr><td colspan="4" class="text-center text-muted py-3">Nenhum produto vinculado a este envio.</td></tr>`;
    }
}
function preencherTabelaProdutosDetalhe(lista) {
    const tbodyProdutos = document.getElementById("tabelaProdutosDetalhe");
    if (!tbodyProdutos) return;

    if (lista && lista.length > 0) {
        tbodyProdutos.innerHTML = "";
        lista.forEach(eq => {
            let produto = eq.produtoNome || eq.nomeProduto || eq.descricaoProduto || eq.nome 
                        || (eq.produto ? (eq.produto.nome || eq.produto.descricao || eq.produto.nomeProduto) : null) 
                        || (eq.idProduto ? "Produto #" + eq.idProduto : '-');

            tbodyProdutos.innerHTML += `
                <tr>
                    <td class="ps-3 fw-bold">${eq.idSistema || '-'}</td>
                    <td>${eq.patrimonio || '-'}</td>
                    <td>${produto}</td>
                    <td>${eq.numeroSerie || eq.serie || '-'}</td>
                </tr>
            `;
        });
    } else {
        tbodyProdutos.innerHTML = `<tr><td colspan="4" class="text-center text-muted py-3">Nenhum produto vinculado a este envio.</td></tr>`;
    }
}

async function cancelarEnvio(idEnvio) {
    const confirmado = await ModalService.confirm(
        "Cancelar Envio", 
        "Tem certeza que deseja cancelar este envio? Os equipamentos retornarão para a filial de origem e o status do envio será cancelado."
    );

    if (!confirmado) return;

    const url = `${contextPath}/api/envios?idEnvio=${idEnvio}`;

    fetch(url, {
        method: 'DELETE'
    })
    .then(async response => {
        const text = await response.text();
        try {
            return JSON.parse(text);
        } catch (e) {
            throw new Error("Resposta inválida do servidor: " + text);
        }
    })
    .then(resultado => {
        if (resultado.sucesso) {
            // Se foi bem-sucedido, usa um aviso de sucesso/atenção amigável
            ModalService.success("Sucesso", resultado.mensagem).then(() => {
                carregarEnvios();
            });
        } else {
            // Se o servidor retornou sucesso: false (como a trava de segurança de filial), 
            // usamos ModalService.warning (amarelo/alerta) em vez de erro técnico vermelho!
            if (typeof ModalService.warning === 'function') {
                ModalService.warning("Atenção de Segurança", resultado.mensagem);
            } else {
                ModalService.error("Atenção", resultado.mensagem);
            }
        }
    })
    .catch(error => {
        console.error("Erro na requisição de cancelamento:", error);
        ModalService.error("Erro Técnico", "Erro ao cancelar o envio: " + error.message);
    });
}

async function efetivarEnvio(idEnvio) {
    const confirmado = await ModalService.confirm(
        "Efetivar Envio", 
        "Deseja realmente despachar este envio? Os equipamentos passarão para o status 'Em Trânsito'."
    );

    if (!confirmado) return;

    fetch(`${contextPath}/api/envios?idEnvio=${idEnvio}&acao=efetivar`, {
        method: 'PUT'
    })
    .then(res => res.json())
    .then(resposta => {
        if (resposta.sucesso) {
            ModalService.success("Sucesso", resposta.mensagem).then(() => {
                // Atualiza a listagem completa diretamente do banco para garantir sincronia do responsavelEnvio
                carregarEnvios();
            });
        } else {
            ModalService.error("Erro", resposta.mensagem);
        }
    })
    .catch(err => {
        console.error("Erro:", err);
        ModalService.error("Erro", "Erro de comunicação ao efetivar o envio.");
    });
}
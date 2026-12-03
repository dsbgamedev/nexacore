/**
 * - Lógica de Lançamento e Gerenciamento de Fretes 
 * - (Versão Final: Proteção contra duplicidade + Validação de Transportadora + ModalService + Permissões Granulares)
 */
/**
 * Lógica de Lançamento e Gerenciamento de Fretes 
 * (Versão Final: Proteção contra duplicidade + Validação de Transportadora + Modal F1 Integrado)
 */
(function() {
    let MODO_EDICAO = false;
    let fretesLancados = [];
    let totalRegistros = 0;
    let registrosPorPagina = 15;
    let paginaAtual = parseInt(document.getElementById('paginaAtualJSP')?.value) || 1;
    let tipoBuscaAtual = 'fretesDoDia'; 
    let termoBuscaAtual = ''; 
    
    let colunaOrdenacao = 'data'; 
    let direcaoOrdenacao = 'DESC';
    
    const contextPath = document.body.dataset.appContextPath || document.body.dataset.contextPath || '';     
    const LANCAR_FRETE_URL = `${contextPath}/LancarFreteServlet`;
    const LISTAR_FRETE_URL = `${contextPath}/ListarFretesServlet`;
    const LISTAR_TRANSP_URL = `${contextPath}/ListarTransportadorasServlet`; 
    const ANALISAR_NOTA_URL = `${contextPath}/AnalisarNotaServlet`;

    const inputPesquisa = document.getElementById('inputPesquisa');
    const btnLimparPesquisa = document.getElementById('btnLimparPesquisa');

    // =========================================================
    // 1. FUNÇÕES DE UTILIDADE E FORMATAÇÃO
    // =========================================================
    const formatNumber = (value) => {
        if (value === null || value === undefined || value === '') return '0,00';
        const numberValue = typeof value === 'string' ? parseFloat(String(value).replace(',', '.')) : value;
        return isNaN(numberValue) ? '0,00' : new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(numberValue);
    };

    const formatCurrency = (value) => {
        if (value === null || value === undefined || value === '') return 'R$ 0,00';
        const numberValue = typeof value === 'string' ? parseFloat(String(value).replace(',', '.')) : value;
        return isNaN(numberValue) ? 'R$ 0,00' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(numberValue);
    };

    const formatToPlain = (formattedValue) => {
        if (!formattedValue) return '0.00';
        let plain = String(formattedValue).replace('R$', '').trim();
        if (plain.includes(',')) {
            plain = plain.replace(/\./g, '').replace(',', '.');
        }
        const num = parseFloat(plain);
        return isNaN(num) ? '0.00' : num.toFixed(2);
    };
    
    const applyMoneyFormat = (input) => {
        input.value = formatNumber(formatToPlain(input.value));
    };
    
    const validarLimiteNumeric = (input) => {
        let plainValue = formatToPlain(input.value);
        const limit = 99999999.99;
        if (parseFloat(plainValue) > limit) {
            input.value = formatNumber(limit.toFixed(2));
            ModalService.error('Limite Excedido', `Valor máximo: ${formatNumber(limit.toFixed(2))}`);
            return false;
        }
        return true;
    };
    
    function calcularValorFrete() {
        const valorNfInput = document.getElementById('valorNf');
        const valorFreteHidden = document.getElementById('valorFreteHidden');
        const porcentagemInput = document.getElementById('porcentagemFrete');
        const unidadeId = document.getElementById('usuarioUnidadeId')?.value;

        const valorNfPlain = parseFloat(formatToPlain(valorNfInput?.value));

        if (!isNaN(valorNfPlain) && valorNfPlain > 0) {
            let resultado = 0;
            let percManual = parseFloat(formatToPlain(porcentagemInput?.value)) || 0;

            if (unidadeId === "8" && porcentagemInput.readOnly) {
                percManual = 2.00;
                porcentagemInput.value = formatNumber(2.00);
            }

            resultado = (valorNfPlain * (percManual / 100)).toFixed(2);
            valorFreteHidden.value = resultado;
        } else {
            if(valorFreteHidden) valorFreteHidden.value = '0.00';
        }
    }

    function initInputMasks() {
        document.querySelectorAll('.maiusculo').forEach(campo => {
            campo.addEventListener('input', function() {
                this.value = this.value.toUpperCase();
            });
        });

        document.querySelectorAll('.money-mask').forEach(input => {
            input.addEventListener('focus', function() { 
                this.value = formatToPlain(this.value); 
                this.select(); 
            });
            input.addEventListener('blur', function() {
                validarLimiteNumeric(this);
                applyMoneyFormat(this); 
                if (this.id === 'valorNf' || this.id === 'porcentagemFrete') calcularValorFrete();
            });
            input.addEventListener('input', function(e) {
                let value = e.target.value.replace(/[^0-9,]/g, ''); 
                e.target.value = value;
            });
            if (input.value) applyMoneyFormat(input);
        });

        const inputNotaFiscal = document.getElementById('notaFiscal');
        if (inputNotaFiscal) {
            inputNotaFiscal.addEventListener('input', (e) => {
                e.target.value = e.target.value.replace(/\D/g, '').toUpperCase(); 
            });
        }
    }

    const formatIsoDateToBR = (isoDate) => {
        if (!isoDate) return '';
        const parts = String(isoDate).split('-');
        return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate; 
    };
	
	// Função para transformar a tecla Enter em TAB nos campos do formulário
	    function configurarEnterComoTab() {
	        const form = document.getElementById('formFrete');
	        if (!form) return;

	        // Seleciona todos os inputs, selects e textareas interativos do formulário
	        const elementos = form.querySelectorAll('input, select, textarea');
	        
	        elementos.forEach((el, index) => {
	            el.addEventListener('keydown', function(e) {
	                // Se for Enter (e não for o campo de busca de transportadora aberto ou botão submit)
	                if (e.key === 'Enter' && this.type !== 'submit' && this.id !== 'transportadoraBusca') {
	                    e.preventDefault(); // Impede o envio do form ou comportamento padrão
	                    
	                    // Pega o próximo elemento focável
	                    const proximo = elementos[index + 1];
	                    if (proximo) {
	                        proximo.focus();
	                        if (proximo.select) proximo.select(); // Seleciona o texto se houver
	                    }
	                }
	            });
	        });
	    }
		
		// Atalho global de Enter para fechar/confirmar modais abertos (como ModalService)
		    document.addEventListener('keydown', function(e) {
		        if (e.key === 'Enter') {
		            const modalAtivo = document.querySelector('.modal.show');
		            if (modalAtivo) {
		                // Procura pelo botão de confirmação, OK ou fechar principal dentro do modal
		                const btnConfirmar = modalAtivo.querySelector('.btn-primary, .btn-success, .btn-ok, [data-bs-dismiss="modal"]');
		                if (btnConfirmar && document.activeElement.tagName !== 'BUTTON') {
		                    e.preventDefault();
		                    btnConfirmar.click();
		                }
		            }
		        }
		    });

	// =========================================================
	    // 2. MODAL DE SELEÇÃO DE TRANSPORTADORAS (F1 / LUPA - APENAS NOME FANTASIA + TECLADO)
	    // =========================================================
	    let paginaModalAtual = 1;
	    const itensPorPaginaModal = 10;
	    let indiceModalAtivo = -1; // Índice selecionado pelas setas na modal

	    window.abrirModalTransportadoras = function() {
	        const modalEl = document.getElementById('modalSelecionarTransportadora');
	        if (!modalEl) return;
	        
	        paginaModalAtual = 1;
	        indiceModalAtivo = -1;
	        const inputBuscaModal = document.getElementById('inputBuscaTransportadoraModal');
	        if (inputBuscaModal) inputBuscaModal.value = '';

	        if (listaTransportadorasFreteGeral.length > 0) {
	            renderizarTabelaTransportadorasModal();
	        } else {
	            fetch(`${LISTAR_TRANSP_URL}?termo=&limite=5000`)
	                .then(r => r.json())
	                .then(data => {
	                    listaTransportadorasFreteGeral = data.transportadoras || data || [];
	                    renderizarTabelaTransportadorasModal();
	                })
	                .catch(err => {
	                    console.error("Erro ao carregar transportadoras para modal:", err);
	                    const tbody = document.getElementById('tabelaModalTransportadorasBody');
	                    if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="text-center text-danger py-3">Erro ao carregar dados.</td></tr>`;
	                });
	        }

	        const bsModal = new bootstrap.Modal(modalEl);
	        bsModal.show();
	        
	        // Foca automaticamente no input de busca da modal após abrir
	        setTimeout(() => inputBuscaModal?.focus(), 200);
	    };

	    function renderizarTabelaTransportadorasModal() {
	        const tbody = document.getElementById('tabelaModalTransportadorasBody');
	        const inputBuscaModal = document.getElementById('inputBuscaTransportadoraModal');
	        if (!tbody) return;
	        
	        tbody.innerHTML = '';
	        indiceModalAtivo = -1;

	        const termoBruto = inputBuscaModal ? inputBuscaModal.value.trim().toLowerCase() : '';

	        // Filtra estritamente pelo NOME FANTASIA na modal
	        const filtradas = listaTransportadorasFreteGeral.filter(t => {
	            const fantasia = (t.nomeFantasia || '').toLowerCase();
	            return fantasia.includes(termoBruto);
	        });
	        
	        if (filtradas.length > 0) {
	            let totalPaginas = Math.ceil(filtradas.length / itensPorPaginaModal);
	            if (paginaModalAtual > totalPaginas) paginaModalAtual = totalPaginas;
	            if (paginaModalAtual < 1) paginaModalAtual = 1;

	            let inicio = (paginaModalAtual - 1) * itensPorPaginaModal;
	            let fim = inicio + itensPorPaginaModal;
	            let itensPagina = filtradas.slice(inicio, fim);

	            itensPagina.forEach((item, index) => {
	                const id = item.id || item.idTransportadora;
	                const razao = item.razaoSocial || item.nome || '';
	                const fantasia = item.nomeFantasia || '-';
	                const cnpj = item.cnpj || '-';

	                const tr = document.createElement('tr');
	                tr.className = 'tr-transportadora-modal';
	                tr.setAttribute('data-index', index);
	                tr.innerHTML = `
	                    <td>${id}</td>
	                    <td>${razao}</td>
	                    <td><strong>${fantasia}</strong></td>
	                    <td>${cnpj}</td>
	                    <td class="text-center">
	                        <button type="button" class="btn btn-primary btn-sm px-2 py-1" onclick="selecionarTransportadoraModal('${id}', '${fantasia.replace(/'/g, "\\'")}')">
	                            Selecionar
	                        </button>
	                    </td>
	                `;
	                tbody.appendChild(tr);
	            });
	            const info = document.getElementById('paginacaoInfoTransportadora');
	            if (info) info.textContent = `Mostrando ${inicio + 1} a ${Math.min(fim, filtradas.length)} de ${filtradas.length} registros`;
	        } else {
	            tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted py-3">Nenhuma transportadora encontrada.</td></tr>`;
	            const info = document.getElementById('paginacaoInfoTransportadora');
	            if (info) info.textContent = `Mostrando 0 de 0`;
	        }
	    }

	    window.selecionarTransportadoraModal = function(id, nomeFantasia) {
	        document.getElementById('transportadoraBusca').value = nomeFantasia;
	        document.getElementById('transportadoraId').value = id;
	        
	        const modalEl = document.getElementById('modalSelecionarTransportadora');
	        const bsModal = bootstrap.Modal.getInstance(modalEl);
	        if (bsModal) bsModal.hide();
	        
	        // Pula para o campo Nota Fiscal após selecionar via modal
	        document.getElementById('notaFiscal')?.focus();
	    };

	    window.mudarPaginaTransportadora = function(direcao) {
	        paginaModalAtual += direcao;
	        renderizarTabelaTransportadorasModal();
	    };

	    // Controle de teclado dentro do input de busca da modal (Setas e Enter)
	    document.addEventListener('DOMContentLoaded', function() {
	        const inputBuscaModal = document.getElementById('inputBuscaTransportadoraModal');
	        if (inputBuscaModal) {
	            inputBuscaModal.addEventListener('keydown', function(e) {
	                const tbody = document.getElementById('tabelaModalTransportadorasBody');
	                if (!tbody) return;
	                const linhas = tbody.querySelectorAll('.tr-transportadora-modal');

	                if (linhas.length === 0) return;

	                if (e.key === 'ArrowDown') {
	                    e.preventDefault();
	                    indiceModalAtivo++;
	                    if (indiceModalAtivo >= linhas.length) indiceModalAtivo = 0;
	                    atualizarDestaqueModal(linhas);
	                } else if (e.key === 'ArrowUp') {
	                    e.preventDefault();
	                    indiceModalAtivo--;
	                    if (indiceModalAtivo < 0) indiceModalAtivo = linhas.length - 1;
	                    atualizarDestaqueModal(linhas);
	                } else if (e.key === 'Enter') {
	                    e.preventDefault();
	                    if (indiceModalAtivo >= 0 && indiceModalAtivo < linhas.length) {
	                        const btnSelecionar = linhas[indiceModalAtivo].querySelector('button');
	                        if (btnSelecionar) btnSelecionar.click();
	                    } else if (linhas.length === 1) {
	                        // Se houver apenas 1 resultado filtrado, seleciona automaticamente ao apertar Enter
	                        const btnSelecionar = linhas[0].querySelector('button');
	                        if (btnSelecionar) btnSelecionar.click();
	                    }
	                }
	            });
	        }
	    });

	    function atualizarDestaqueModal(linhas) {
	        linhas.forEach((tr, idx) => {
	            if (idx === indiceModalAtivo) {
	                tr.classList.add('table-active', 'bg-light');
	                tr.scrollIntoView({ block: 'nearest' });
	            } else {
	                tr.classList.remove('table-active', 'bg-light');
	            }
	        });
	    }

    // =========================================================
    // 3. RENDERIZAÇÃO E TOTAIS
    // =========================================================
    function adicionarLinhaTabela(frete) {
        const tbody = document.getElementById('tbodyFretesSessao');
        const freteId = frete.idFrete || frete.id || ''; 
        const newRow = tbody.insertRow(-1);
        newRow.setAttribute('data-id', freteId);
        newRow.id = `frete-row-${freteId}`;

        newRow.insertCell(0).textContent = freteId;
        newRow.insertCell(1).textContent = formatIsoDateToBR(frete.dataLancamento); 
        newRow.insertCell(2).textContent = frete.horaLancamento || ''; 
        newRow.insertCell(3).textContent = frete.nomeEmpresa || '';
        newRow.insertCell(4).textContent = frete.nomeTransportadora || '';
        newRow.insertCell(5).textContent = frete.nomeCliente || '';
        newRow.insertCell(6).textContent = frete.notaFiscal || '';
        newRow.insertCell(7).textContent = frete.volume || '0';
        newRow.insertCell(8).textContent = formatNumber(frete.pesoLiquido);
        newRow.insertCell(9).textContent = formatCurrency(frete.valorNf);
        newRow.insertCell(10).textContent = frete.observacao || '';
        newRow.insertCell(11).textContent = formatCurrency(frete.valorFrete);
        newRow.insertCell(12).textContent = formatNumber(frete.porcentagemFrete) + '%';

        const acoes = newRow.insertCell(13);
        acoes.classList.add('td-actions'); 

        let htmlAcoes = '';
        if (typeof PERMISSOES_FRETE !== 'undefined') {
            if (PERMISSOES_FRETE.editar) {
                htmlAcoes += `<button class="btn btn-sm btn-info btn-editar-frete me-1" data-id="${freteId}" title="Editar"><i class="fas fa-edit"></i></button>`;
            }
            if (PERMISSOES_FRETE.excluir) {
                htmlAcoes += `<button class="btn btn-sm btn-danger btn-excluir-frete" data-id="${freteId}" title="Excluir"><i class="fas fa-trash-alt"></i></button>`;
            }
        }
        acoes.innerHTML = htmlAcoes;
    }

    function renderizarTabela() {
        const tbody = document.getElementById('tbodyFretesSessao');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        if (fretesLancados.length === 0) {
            document.getElementById('mensagemFretesVazio').style.display = 'block';
        } else {
            document.getElementById('mensagemFretesVazio').style.display = 'none';
            fretesLancados.forEach(f => adicionarLinhaTabela(f));
        }

        calcularTotais();
        renderizarPaginacao();
        atualizarIconesOrdenacao(); 
    }

    function calcularTotais() {
        let tVol = 0, tPeso = 0, tNf = 0, tFrete = 0;
        fretesLancados.forEach(f => {
            tVol   += parseInt(f.volume || 0, 10);
            tPeso  += parseFloat(f.pesoLiquido || 0);
            tNf    += parseFloat(f.valorNf || 0);
            tFrete += parseFloat(f.valorFrete || 0); 
        });
        document.getElementById('totalVolume').textContent = tVol;
        document.getElementById('totalPesoLiquido').textContent = formatNumber(tPeso);
        document.getElementById('totalValorNf').textContent = formatCurrency(tNf);
        document.getElementById('totalValorFrete').textContent = formatCurrency(tFrete);
    }

    function renderizarPaginacao() {
        const container = document.getElementById('paginacaoContainer');
        const statusDiv = document.getElementById('statusPaginacao');
        if (!container || !statusDiv) return;

        const totalPaginas = Math.ceil(totalRegistros / registrosPorPagina);
        if (totalRegistros === 0 || totalPaginas <= 1) {
            container.innerHTML = '';
            statusDiv.textContent = totalRegistros > 0 ? `Mostrando ${totalRegistros} registro(s).` : '';
            return;
        }

        let html = '<ul class="pagination justify-content-center pagination-sm mb-0">';
        html += `<li class="page-item ${paginaAtual === 1 ? 'disabled' : ''}"><a class="page-link" href="#" data-page="1">««</a></li>`;
        html += `<li class="page-item ${paginaAtual === 1 ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${paginaAtual - 1}">Anterior</a></li>`;

        for (let i = 1; i <= totalPaginas; i++) {
            if (i === 1 || i === totalPaginas || (i >= paginaAtual - 2 && i <= paginaAtual + 2)) {
                html += `<li class="page-item ${i === paginaAtual ? 'active' : ''}"><a class="page-link" href="#" data-page="${i}">${i}</a></li>`;
            } else if (i === paginaAtual - 3 || i === paginaAtual + 3) {
                html += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
            }
        }

        html += `<li class="page-item ${paginaAtual === totalPaginas ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${paginaAtual + 1}">Próxima</a></li>`;
        html += `<li class="page-item ${paginaAtual === totalPaginas ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${totalPaginas}">»»</a></li>`;
        html += '</ul>';
        container.innerHTML = html;

        container.querySelectorAll('.page-link').forEach(link => {
            link.addEventListener('click', e => {
                e.preventDefault();
                const p = parseInt(e.target.dataset.page);
                if (!isNaN(p) && p !== paginaAtual) {
                    buscarFretes(tipoBuscaAtual, termoBuscaAtual, p);
                }
            });
        });

        const inicioRegistro = (paginaAtual - 1) * registrosPorPagina + 1;
        const fimRegistro = Math.min(paginaAtual * registrosPorPagina, totalRegistros);
        statusDiv.textContent = `Mostrando ${inicioRegistro} a ${fimRegistro} de ${totalRegistros} registros`;
    }

    // =========================================================
    // 4. PERSISTÊNCIA, BUSCA E ORDENAÇÃO
    // =========================================================
    function buscarFretes(tipo, termo, pagina) {
        tipoBuscaAtual = tipo; 
        termoBuscaAtual = termo; 
        paginaAtual = pagina;

        const params = new URLSearchParams({ 
            action: tipo, 
            termo: termo || '', 
            pagina: pagina, 
            registrosPorPagina: registrosPorPagina,
            orderBy: colunaOrdenacao, 
            orderDir: direcaoOrdenacao  
        });

        fetch(LANCAR_FRETE_URL + '?' + params.toString(), { method: 'POST' })
        .then(r => r.json())
        .then(data => {
            fretesLancados = data.fretes || [];
            totalRegistros = data.totalRegistros || 0;
            renderizarTabela();
        }).catch(err => console.error('Erro:', err));
    }

    function configurarOrdenacaoCabecalho() {
        document.querySelectorAll('#tabelaFretesLancados thead th[data-coluna]').forEach(th => {
            th.addEventListener('click', () => {
                const coluna = th.getAttribute('data-coluna');
                if (colunaOrdenacao === coluna) {
                    direcaoOrdenacao = (direcaoOrdenacao === 'ASC') ? 'DESC' : 'ASC';
                } else {
                    colunaOrdenacao = coluna;
                    direcaoOrdenacao = 'ASC';
                }
                buscarFretes(tipoBuscaAtual, termoBuscaAtual, 1);
            });
        });
    }

    function atualizarIconesOrdenacao() {
        document.querySelectorAll('#tabelaFretesLancados thead th i.sort-icon').forEach(icon => {
            icon.className = 'fas fa-sort sort-icon'; 
            icon.style.color = '#ccc';
        });
        const thAtivo = document.querySelector(`#tabelaFretesLancados thead th[data-coluna="${colunaOrdenacao}"]`);
        if (thAtivo) {
            const icon = thAtivo.querySelector('i.sort-icon');
            if (icon) {
                icon.className = direcaoOrdenacao === 'ASC' ? 'fas fa-sort-up sort-icon' : 'fas fa-sort-down sort-icon';
                icon.style.color = '#000';
            }
        }
    }

    function handleFormSubmit(e) {
        e.preventDefault();
        
        if (typeof PERMISSOES_FRETE !== 'undefined') {
            if (MODO_EDICAO && !PERMISSOES_FRETE.editar) {
                ModalService.error('Acesso Negado', 'Você não possui permissão para editar fretes.');
                return;
            }
            if (!MODO_EDICAO && !PERMISSOES_FRETE.inserir) {
                ModalService.error('Acesso Negado', 'Você não possui permissão para lançar novos fretes.');
                return;
            }
        }

        const pesoVal = parseFloat(formatToPlain(document.getElementById('pesoLiquido').value)) || 0;
        const valorNfVal = parseFloat(formatToPlain(document.getElementById('valorNf').value)) || 0;
        const porcentagemVal = parseFloat(formatToPlain(document.getElementById('porcentagemFrete').value)) || 0;

        if (pesoVal <= 0) {
            ModalService.warning('Campo Obrigatório', 'O Peso Líquido deve ser maior que 0,00');
            document.getElementById('pesoLiquido').focus();
            return;
        }
        if (valorNfVal <= 0) {
            ModalService.warning('Campo Obrigatório', 'O Valor da NF deve ser maior que 0,00');
            document.getElementById('valorNf').focus();
            return;
        }
        if (porcentagemVal <= 0) {
            ModalService.warning('Campo Obrigatório', 'A Porcentagem do Frete deve ser maior que 0,00');
            document.getElementById('porcentagemFrete').focus();
            return;
        }

        const btnSalvar = document.querySelector('button[type="submit"]');
        const btnTexto = document.getElementById('btnText');

        if (btnSalvar.disabled) return;

        calcularValorFrete();
        const freteCalculado = parseFloat(document.getElementById('valorFreteHidden').value);
        
        if (isNaN(freteCalculado) || freteCalculado < 0) {
            ModalService.error('Erro', 'O valor do frete calculado é inválido.');
            return;
        }

        btnSalvar.disabled = true;
        const originalText = btnTexto.textContent;
        btnTexto.textContent = 'Salvando...';

        const payload = {
            id: MODO_EDICAO ? parseInt(document.getElementById('idFrete').value) : null,
            idTransportadora: parseInt(document.getElementById('transportadoraId').value),
            notaFiscal: document.getElementById('notaFiscal').value.trim(),
            volume: parseInt(document.getElementById('volume').value) || 0,
            nomeEmpresa: document.getElementById('nomeEmpresa').value.trim().toUpperCase(),
            nomeCliente: document.getElementById('nomeCliente').value.trim().toUpperCase(),
            pesoLiquido: parseFloat(formatToPlain(document.getElementById('pesoLiquido').value)),
            valorNf: parseFloat(formatToPlain(document.getElementById('valorNf').value)),
            valorFrete: freteCalculado, 
            porcentagemFrete: parseFloat(formatToPlain(document.getElementById('porcentagemFrete').value)) || 0,
            observacao: document.getElementById('observacao').value.trim().toUpperCase()
        };

        fetch(LANCAR_FRETE_URL, {
            method: MODO_EDICAO ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
        .then(r => r.json())
        .then(data => {
            if(data.success) {
                ModalService.success('Sucesso', 'Operação realizada!');
                resetarFormulario();
                buscarFretes(tipoBuscaAtual, termoBuscaAtual, MODO_EDICAO ? paginaAtual : 1);
            } else {
                ModalService.error('Erro', data.message || 'Erro ao salvar frete.');
                btnSalvar.disabled = false;
                btnTexto.textContent = originalText;
            }
        })
        .catch(err => {
            console.error('Erro:', err);
            ModalService.error('Erro Crítico', 'Erro de comunicação com o servidor.');
            btnSalvar.disabled = false;
            btnTexto.textContent = originalText;
        });
    }

    function resetarFormulario() {
        MODO_EDICAO = false;
        document.getElementById('formFrete').reset();
        document.getElementById('idFrete').value = '';
        
        const unidadeId = document.getElementById('usuarioUnidadeId')?.value;
        const campoPct = document.getElementById('porcentagemFrete');

        if (unidadeId === "8") {
            campoPct.value = formatNumber(2.00);
            campoPct.readOnly = true;
            const chk = document.getElementById('chkAlterarPorcentagem');
            if(chk) chk.checked = false;
            const icone = document.getElementById('iconeCadeado');
            if(icone) icone.className = "fas fa-lock text-muted";
        } else {
            campoPct.value = "";
            campoPct.readOnly = false;
        }

        document.querySelectorAll('.money-mask').forEach(i => {
            if(i.id !== 'porcentagemFrete') i.value = formatNumber(0);
        });

        document.getElementById('valorFreteHidden').value = '0.00';
        document.getElementById('transportadoraId').value = '';
        document.getElementById('transportadoraBusca').value = '';
        document.getElementById('btnText').textContent = 'Inserir na Lista e Salvar';
        
        const btnSalvar = document.querySelector('button[type="submit"]');
        if(btnSalvar) btnSalvar.disabled = false;
    }

    function handleDeleteFrete(id) {
        if (typeof PERMISSOES_FRETE !== 'undefined' && !PERMISSOES_FRETE.excluir) {
            ModalService.error('Acesso Negado', 'Você não possui permissão para excluir fretes.');
            return;
        }

        fetch(`${LANCAR_FRETE_URL}?id=${id}`, { method: 'DELETE' })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                ModalService.success('Sucesso', 'Excluído!');
                buscarFretes(tipoBuscaAtual, termoBuscaAtual, paginaAtual);
            } else {
                ModalService.error('Erro', data.message || 'Não foi possível excluir o frete.');
            }
        });
    }

    function carregarFreteParaEdicao(id) {
        if (typeof PERMISSOES_FRETE !== 'undefined' && !PERMISSOES_FRETE.editar) {
            ModalService.error('Acesso Negado', 'Você não possui permissão para editar fretes.');
            return;
        }

        const f = fretesLancados.find(x => (x.idFrete || x.id) == id); 
        if (!f) return;

        MODO_EDICAO = true;
        
        document.getElementById('idFrete').value = f.id || f.idFrete;
        document.getElementById('transportadoraId').value = f.idTransportadora; 
        document.getElementById('transportadoraBusca').value = f.nomeTransportadora || '';
        document.getElementById('notaFiscal').value = f.notaFiscal;
        document.getElementById('volume').value = f.volume;
        document.getElementById('nomeEmpresa').value = (f.nomeEmpresa || '').toUpperCase();
        document.getElementById('nomeCliente').value = (f.nomeCliente || '').toUpperCase();
        document.getElementById('pesoLiquido').value = formatNumber(f.pesoLiquido);
        document.getElementById('valorNf').value = formatNumber(f.valorNf);
        document.getElementById('valorFreteHidden').value = (f.valorFrete || 0).toFixed(2); 
        document.getElementById('observacao').value = (f.observacao || '').toUpperCase(); 
        
        document.getElementById('btnText').textContent = 'Atualizar Frete';
        document.getElementById('formFrete').scrollIntoView({ behavior: 'smooth' });

        const campoPct = document.getElementById('porcentagemFrete');
        const unidadeId = document.getElementById('usuarioUnidadeId')?.value;

        if (f.porcentagemFrete !== undefined && f.porcentagemFrete !== null) {
            campoPct.value = formatNumber(f.porcentagemFrete);
        } else if (unidadeId !== "8" && f.valorNf > 0) {
            const percRecuperada = (f.valorFrete / f.valorNf) * 100;
            campoPct.value = formatNumber(percRecuperada);
        } else if (unidadeId === "8") {
            campoPct.value = formatNumber(2.00);
        }
    }

     	// =========================================================
	    // 5. AUTOCOMPLETE DE TRANSPORTADORA & ATALHO F1 (CACHE TOTAL)
	    // =========================================================
		// =========================================================
		    // 5. AUTOCOMPLETE DE TRANSPORTADORA & ATALHO F1 (APENAS FANTASIA + TECLADO + PULAR CAMPO)
		    // =========================================================
		    let listaTransportadorasFreteGeral = [];

		    function initAutocomplete() {
		        const inputBusca = document.getElementById('transportadoraBusca');
		        const inputId = document.getElementById('transportadoraId');
		        const lista = document.getElementById('listaSugestoes');
		        const btnModal = document.getElementById('btnModalTransportadora');

		        if (!inputBusca || !lista) return;

		        let indiceAtivo = -1; 

		        const carregarListaSeNecessario = (callback) => {
		            if (listaTransportadorasFreteGeral.length > 0) {
		                callback(listaTransportadorasFreteGeral);
		                return;
		            }
		            fetch(`${LISTAR_TRANSP_URL}?termo=&limite=5000`)
		                .then(r => r.json())
		                .then(data => {
		                    listaTransportadorasFreteGeral = data.transportadoras || data || [];
		                    callback(listaTransportadorasFreteGeral);
		                })
		                .catch(err => {
		                    console.error("Erro ao carregar transportadoras:", err);
		                    callback([]);
		                });
		        };

		        carregarListaSeNecessario(() => {});

		        // Digitação: Filtra estritamente pelo Nome Fantasia
		        inputBusca.addEventListener('input', debounce(function(e) {
		            const termoBruto = e.target.value.trim().toLowerCase();
		            indiceAtivo = -1;

		            if (termoBruto.length < 1) { 
		                lista.style.display = 'none'; 
		                inputId.value = '';
		                return; 
		            }

		            carregarListaSeNecessario((todas) => {
		                lista.innerHTML = '';
		                
		                const filtradas = todas.filter(t => {
		                    const fantasia = (t.nomeFantasia || '').toLowerCase();
		                    return fantasia.includes(termoBruto);
		                }).slice(0, 10);

		                if (filtradas.length > 0) {
		                    filtradas.forEach((item, index) => {
		                        const id = item.id || item.idTransportadora;
		                        const fantasia = item.nomeFantasia || '';
		                        
		                        const btn = document.createElement('button');
		                        btn.type = 'button';
		                        btn.className = 'list-group-item list-group-item-action text-start py-2 item-sugestao';
		                        btn.setAttribute('data-index', index);
		                        
		                        // Exibe apenas o Nome Fantasia
		                        btn.innerHTML = `<strong>${fantasia}</strong>`;
		                        
		                        btn.onmousedown = (ev) => {
		                            ev.preventDefault();
		                            selecionarItem(id, fantasia);
		                        };
		                        lista.appendChild(btn);
		                    });
		                    lista.style.display = 'block';
		                } else { 
		                    lista.style.display = 'none'; 
		                    inputId.value = '';
		                }
		            });
		        }, 150));

		        function selecionarItem(id, nomeFantasia) {
		            inputBusca.value = nomeFantasia;
		            inputId.value = id;
		            lista.style.display = 'none';
		            indiceAtivo = -1;
		            // Pula para o campo de Nota Fiscal (próximo campo)
		            document.getElementById('notaFiscal')?.focus();
		        }

		        // Navegação por Teclado e Pular para o próximo campo (Nota Fiscal)
		        inputBusca.addEventListener('keydown', function(e) {
		            if (e.key === 'F1') {
		                e.preventDefault();
		                if (typeof window.abrirModalTransportadoras === 'function') {
		                    window.abrirModalTransportadoras();
		                }
		                return;
		            }

		            const botoes = lista.querySelectorAll('.item-sugestao');
		            
		            if (lista.style.display === 'block' && botoes.length > 0) {
		                if (e.key === 'ArrowDown') {
		                    e.preventDefault();
		                    indiceAtivo++;
		                    if (indiceAtivo >= botoes.length) indiceAtivo = 0;
		                    atualizarDestaque(botoes);
		                    return;
		                } else if (e.key === 'ArrowUp') {
		                    e.preventDefault();
		                    indiceAtivo--;
		                    if (indiceAtivo < 0) indiceAtivo = botoes.length - 1;
		                    atualizarDestaque(botoes);
		                    return;
		                } else if (e.key === 'Enter') {
		                    e.preventDefault();
		                    if (indiceAtivo >= 0 && indiceAtivo < botoes.length) {
		                        botoes[indiceAtivo].onmousedown(new MouseEvent('mousedown'));
		                    } else if (botoes.length === 1) {
		                        // Se houver apenas 1 sugestão na lista, seleciona com Enter automaticamente
		                        const únicoBtn = botoes[0];
		                        const idTransportadora = únicoBtn.getAttribute('data-id') || ''; 
		                        // Dispara a seleção pegando o texto do botão
		                        botoes[0].onmousedown(new MouseEvent('mousedown'));
		                    }
		                    return;
		                }
		            }

		            // Se a lista estiver fechada ou o usuário apertar Enter direto, pula para o campo Nota Fiscal
		            if (e.key === 'Enter') {
		                e.preventDefault();
		                document.getElementById('notaFiscal')?.focus();
		            }
		        });

		        function atualizarDestaque(botoes) {
		            botoes.forEach((btn, idx) => {
		                if (idx === indiceAtivo) {
		                    btn.classList.add('active');
		                    btn.scrollIntoView({ block: 'nearest' });
		                } else {
		                    btn.classList.remove('active');
		                }
		            });
		        }

		        // Evento de input da modal para busca em tempo real (Nome Fantasia)
		        const inputBuscaModal = document.getElementById('inputBuscaTransportadoraModal');
		        if (inputBuscaModal) {
		            inputBuscaModal.addEventListener('input', debounce(function(e) {
		                paginaModalAtual = 1;
		                renderizarTabelaTransportadorasModal();
		            }, 150));
		        }

		        if (btnModal) {
		            btnModal.addEventListener('click', function() {
		                if (typeof window.abrirModalTransportadoras === 'function') {
		                    window.abrirModalTransportadoras();
		                }
		            });
		        }

		        document.addEventListener('click', (e) => {
		            if (!inputBusca.contains(e.target) && !lista.contains(e.target)) {
		                lista.style.display = 'none';
		            }
		        });
		    }
    // =========================================================
    // 6. INTEGRAÇÃO COM I.A. (ANÁLISE DE NOTA)
    // =========================================================
    function initIAFoto() {
        const inputFoto = document.getElementById('fotoDanfe');
        const statusIA = document.getElementById('statusIA');

        if (inputFoto) {
            inputFoto.addEventListener('change', function(e) {
                const arquivo = e.target.files[0];
                if (!arquivo) return;

                statusIA.style.display = 'block';
                statusIA.className = "form-text mt-2 text-primary animate-pulse";
                statusIA.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Analisando nota...';

                const formData = new FormData();
                formData.append("imagem", arquivo);

                fetch(`${contextPath}/AnalisarNotaServlet`, {
                    method: 'POST',
                    body: formData
                })
                .then(res => res.json())
                .then(dados => {
                    if (dados.sucesso) {
                        document.getElementById('notaFiscal').value = dados.notaFiscal || '';
                        document.getElementById('nomeCliente').value = (dados.cliente || '').toUpperCase();
                        document.getElementById('pesoLiquido').value = formatNumber(dados.peso || 0);
                        document.getElementById('valorNf').value = formatNumber(dados.valorNf || 0);
                        
                        if (dados.idTransportadora) {
                            document.getElementById('transportadoraId').value = dados.idTransportadora;
                            document.getElementById('transportadoraBusca').value = (dados.nomeTransportadora || '').toUpperCase();
                        }

                        calcularValorFrete();
                        statusIA.className = "form-text mt-2 text-success fw-bold";
                        statusIA.innerHTML = '<i class="fas fa-check-circle"></i> Nota processada com sucesso!';
                    } else {
                        statusIA.className = "form-text mt-2 text-danger";
                        statusIA.innerHTML = '<i class="fas fa-times-circle"></i> Erro: ' + (dados.mensagem || 'Não foi possível ler.');
                    }
                })
                .catch(() => {
                    statusIA.className = "form-text mt-2 text-danger";
                    statusIA.innerHTML = 'Falha na conexão com o servidor.';
                });
            });
        }
    }

    // =========================================================
    // 7. INICIALIZAÇÃO E LISTENERS
    // =========================================================
    function debounce(f, d) { 
        let t; 
        return (...a) => { clearTimeout(t); t = setTimeout(() => f.apply(this, a), d); }; 
    }

    document.addEventListener('DOMContentLoaded', function() {
        initInputMasks();
        configurarOrdenacaoCabecalho(); 
        initAutocomplete(); 
		configurarEnterComoTab();
        document.getElementById('formFrete')?.addEventListener('submit', handleFormSubmit);
        document.getElementById('btnLimparCancelar')?.addEventListener('click', resetarFormulario);
        
        fretesLancados = [];
        totalRegistros = 0;
        renderizarTabela(); 
    
        const unidadeId = document.getElementById('usuarioUnidadeId')?.value?.trim();
        const campoPct = document.getElementById('porcentagemFrete');
        const containerPerc = document.getElementById('containerPorcentagem');
        const chkAlterar = document.getElementById('chkAlterarPorcentagem');
        const icone = document.getElementById('iconeCadeado');
        const labelTrava = document.getElementById('labelTravaMatriz');

        if (containerPerc) containerPerc.style.display = 'block';

        if (unidadeId === "7") {
            if (labelTrava) labelTrava.style.display = 'inline';
            
            campoPct.value = formatNumber(2.00);
            campoPct.readOnly = true;
            if (icone) icone.className = "fas fa-lock text-muted";
            if (chkAlterar) chkAlterar.checked = false;

            chkAlterar?.addEventListener('change', function() {
                if (this.checked) {
                    campoPct.readOnly = false;
                    if (icone) icone.className = "fas fa-lock-open text-success";
                } else {
                    campoPct.readOnly = true;
                    campoPct.value = formatNumber(2.00);
                    if (icone) icone.className = "fas fa-lock text-muted";
                    calcularValorFrete(); 
                }
            });
        } else {
            if (labelTrava) labelTrava.style.display = 'none';
            if (campoPct) {
                campoPct.value = ""; 
                campoPct.readOnly = false;
            }
        }

        const tbody = document.getElementById('tbodyFretesSessao');
        tbody?.addEventListener('click', function(e) {
            const btnDel = e.target.closest('.btn-excluir-frete');
            const btnEdit = e.target.closest('.btn-editar-frete');
            if (btnDel) {
                if (MODO_EDICAO) {
                    ModalService.warning('Ação Não Permitida', 'Salve ou limpe a edição atual antes de excluir.');
                    return;
                }
                const id = btnDel.dataset.id;
                ModalService.confirm('Excluir', 'Confirmar exclusão?').then(ok => { if(ok) handleDeleteFrete(id); });
            }
            if (btnEdit) carregarFreteParaEdicao(btnEdit.dataset.id);
        });

        btnLimparPesquisa?.addEventListener('click', () => {
            if (inputPesquisa) inputPesquisa.value = '';
            buscarFretes('fretesDoDia', '', 1); 
        });

        inputPesquisa?.addEventListener('input', debounce((e) => {
            const t = e.target.value.trim();
            if (t.length === 0) {
                buscarFretes('fretesDoDia', '', 1);
            } else if (t.length >= 2) {
                buscarFretes('buscaGeral', t, 1);
            }
        }, 400));

        // Evento de filtro dentro do modal de transportadoras
		const inputBuscaModal = document.getElementById('inputBuscaTransportadoraModal');
        if (inputBuscaModal) {
            inputBuscaModal.addEventListener('input', debounce(function(e) {
                termoModalAtual = e.target.value.toLowerCase().trim();
                paginaModalAtual = 1; // Reseta para a primeira página ao filtrar
                renderizarTabelaTransportadorasModal();
            }, 150));
        }
        buscarFretes('fretesDoDia', '', 1);
        initIAFoto();
    });

})();
<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<%@ page import="model.Usuario" %>
<%
    String ctx = request.getContextPath();
    Usuario usuarioCtrl = (Usuario) session.getAttribute("usuarioLogado");
    String loginUsuarioAtual = "";
    if (usuarioCtrl != null) {
        try {
            loginUsuarioAtual = usuarioCtrl.getUsername();
        } catch (Exception ignored) {
        }
    }
%>
<c:if test="${empty sessionScope.usuarioLogado}">
    <c:redirect url="${pageContext.request.contextPath}/LoginServlet?message=session_expired"/>
</c:if>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>NexaCore - Controle de Recebimento</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" rel="stylesheet">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/global.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/layout.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/menu.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/controle-recebimento.css">
</head>
<body class="nexacore-layout"
      data-app-context-path="<%=ctx%>"
      data-id-filial="${empty sessionScope.idFilialAtiva ? 6 : sessionScope.idFilialAtiva}"
      data-usuario-logado="<%=loginUsuarioAtual != null ? loginUsuarioAtual : ""%>">
    <jsp:include page="/WEB-INF/jsp/layout/sidebar.jsp" />

    <main id="main-content" class="nexacore-main">
        <jsp:include page="/WEB-INF/jsp/layout/topbar.jsp" />

        <div class="container-fluid py-4">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                <div>
                    <h4 class="mb-1 fw-bold">Controle de Recebimento</h4>
                    <small class="text-muted">Notas recebidas, emitidas, pendências de cupom e Cross Docking</small>
                </div>
                <div class="d-flex gap-2">
                    <a href="<%=ctx%>/ResumoRecebimentoServlet" class="btn btn-outline-secondary d-flex align-items-center gap-1">
                        <i class="bi bi-bar-chart-line"></i> Resumo de Recebimento
                    </a>
                    <button type="button" id="btnNovaMovimentacao" class="btn btn-primary d-flex align-items-center gap-1">
                        <i class="bi bi-plus-lg"></i> Nova Movimentação
                    </button>
                </div>
            </div>

            <!-- Cards de resumo -->
            <div class="row g-3 mb-4 row-cols-1 row-cols-sm-2 row-cols-xl-5 recebimento-resumo-grid">
                <div class="col">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Registros Filtrados</div>
                            <div id="kpiQtdRegistros" class="recebimento-resumo-valor mt-1">0</div>
                        </div>
                    </div>
                </div>
                <div class="col">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Valor Total (R$)</div>
                            <div id="kpiValorTotal" class="recebimento-resumo-valor mt-1">R$ 0,00</div>
                        </div>
                    </div>
                </div>
                <div class="col">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Finalizados</div>
                            <div id="kpiFinalizados" class="recebimento-resumo-valor text-success mt-1">0</div>
                        </div>
                    </div>
                </div>
                <div class="col">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Pendentes</div>
                            <div id="kpiPendentes" class="recebimento-resumo-valor text-warning mt-1">0</div>
                        </div>
                    </div>
                </div>
                <div class="col">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Cancelados</div>
                            <div id="kpiCancelados" class="recebimento-resumo-valor text-danger mt-1">0</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Filtros -->
            <div class="card shadow-sm mb-4">
                <div class="card-body row g-2 align-items-end">
                    <div class="col-md-2">
                        <label for="filtroDataInicio" class="form-label small fw-semibold">Data Início</label>
                        <input type="date" class="form-control form-control-sm" id="filtroDataInicio" name="filtroDataInicio">
                    </div>
                    <div class="col-md-2">
                        <label for="filtroDataFim" class="form-label small fw-semibold">Data Fim</label>
                        <input type="date" class="form-control form-control-sm" id="filtroDataFim" name="filtroDataFim">
                    </div>
                    <div class="col-md-4">
                        <label for="filtroTipo" class="form-label small fw-semibold">Tipo de Movimentação</label>
                        <select id="filtroTipo" class="form-select form-select-sm">
                            <option value="TODOS">Todos os tipos</option>
                        </select>
                    </div>
                    <div class="col-md-2">
                        <label for="filtroStatus" class="form-label small fw-semibold">Status</label>
                        <select id="filtroStatus" class="form-select form-select-sm">
                            <option value="TODOS">Todos</option>
                        </select>
                    </div>
                    <div class="col-md-2 d-flex gap-2">
                        <button id="btnFiltrar" type="button" class="btn btn-dark btn-sm w-100">Filtrar</button>
                        <button id="btnLimpar" type="button" class="btn btn-outline-secondary btn-sm">Limpar</button>
                    </div>

                    <div class="col-12">
                        <label for="filtroBusca" class="form-label small fw-semibold">Buscar ID, NF, Pedido ou Parceiro</label>
                        <input id="filtroBusca" type="text" class="form-control form-control-sm" placeholder="Ex.: 1, 648376, 2815675, BASTON...">
                    </div>
                </div>
            </div>

            <!-- Tabela -->
            <div class="card shadow-sm recebimento-tabela-card">
                <div class="table-responsive">
                    <div class="card-footer bg-white d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 px-3">
                        <div id="paginacaoInfo" class="small text-muted">Mostrando 0 de 0 registros</div>
                        <nav aria-label="Paginação de registros">
                            <ul id="paginacaoControles" class="pagination pagination-sm mb-0"></ul>
                        </nav>
                    </div>
                    <table class="table table-hover align-middle mb-0 recebimento-tabela">
                        <thead class="table-light">
                            <tr>
                                <th>ID</th>
                                <th>Tipo</th>
                                <th>Planej.</th>
                                <th>Parceiro</th>
                                <th>Nº Nota</th>
                                <th>Pedido Cross</th>
                                <th>Emissão</th>
                                <th>Recebida</th>
                                <th>Lançamento</th>
                                <th class="text-end">Qtd</th>
                                <th class="text-end">Valor (R$)</th>
                                <th>Usuário / Resp.</th>
                                <th>Status</th>
                                <th>Fotos</th>
                                <th class="text-end">Ações</th>
                            </tr>
                        </thead>
                        <tbody id="corpoTabelaRecebimento">
                            <tr>
                                <td colspan="15" class="text-center py-4 text-muted">Carregando registros...</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <jsp:include page="/WEB-INF/jsp/layout/footer.jsp" />
    </main>

    <!-- Modal Nova / Editar Movimentação -->
    <div class="modal fade" id="modalMovimentacao" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg">
            <form id="formMovimentacao" class="modal-content" novalidate>
                <input type="hidden" id="movIdNota" name="idNota" value="">
                <input type="hidden" id="movAcao" name="acao" value="criar">

                <div class="modal-header">
                    <h5 class="modal-title" id="tituloModalMovimentacao">Nova Movimentação</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
                </div>
                <div class="modal-body row g-3">
                    <div class="col-md-4">
                        <label for="movTipo" class="form-label">Tipo de Movimentação <span class="text-danger">*</span></label>
                        <select id="movTipo" name="tipoMovimentacao" class="form-select nav-enter" required>
                            <option value="">Carregando tipos...</option>
                        </select>
                    </div>
                    <div class="col-md-2">
                        <label for="movPlanejamento" class="form-label">Planejamento <span class="text-danger">*</span></label>
                        <select id="movPlanejamento" name="idPlanejamento" class="form-select nav-enter" required>
                            <option value="">Selecione...</option>
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label for="movDirecao" class="form-label">Direção</label>
                        <select id="movDirecao" name="direcao" class="form-select nav-enter" required>
                            <option value="RECEBIDA">RECEBIDA</option>
                            <option value="EMITIDA">EMITIDA</option>
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label for="movStatus" class="form-label">Status</label>
                        <select id="movStatus" name="statusEntrada" class="form-select nav-enter">
                            <option value="">Carregando status...</option>
                        </select>
                    </div>
                    <div class="col-md-6">
                        <label for="movParceiro" class="form-label">Fornecedor / Cliente</label>
                        <input id="movParceiro" name="parceiroNome" type="text" class="form-control nav-enter" placeholder="Ex.: BASTON, SKF...">
                    </div>
                    <div class="col-md-3">
                        <label for="movNumeroNota" class="form-label">Nº Nota</label>
                        <input id="movNumeroNota" name="numeroNota" type="text" inputmode="numeric" autocomplete="off" class="form-control nav-enter">
                    </div>
                    <div class="col-md-3">
                        <label for="movPedidoCross" class="form-label">Pedido Cross</label>
                        <input id="movPedidoCross" name="pedidoCross" type="text" class="form-control nav-enter">
                    </div>
                    <div class="col-md-4">
                        <label for="movDataEmissao" class="form-label">Data Emissão <span class="text-danger">*</span></label>
                        <input id="movDataEmissao" name="dataEmissao" type="date" class="form-control nav-enter" required>
                    </div>
                    <div class="col-md-4">
                        <label for="movDataRecebida" class="form-label">Data Recebida <span class="text-danger">*</span></label>
                        <input id="movDataRecebida" name="dataRecebida" type="date" class="form-control nav-enter" required>
                    </div>
                    <div class="col-md-4">
                        <label for="movDataLancamento" class="form-label">Data Lançamento</label>
                        <input id="movDataLancamento" name="dataLancamento" type="date" class="form-control nav-enter">
                    </div>
                    <div class="col-md-6">
                        <label for="movQtdItens" class="form-label">Qtd. Itens</label>
                        <input id="movQtdItens" name="qtdItens" type="text" inputmode="numeric" autocomplete="off" class="form-control nav-enter" value="1" required>
                    </div>
                    <div class="col-md-6">
                        <label for="movValorTotal" class="form-label">Valor Total (R$)</label>
                        <input id="movValorTotal" name="valorTotal" type="text" inputmode="numeric" autocomplete="off" class="form-control nav-enter" value="0,00">
                    </div>
                    <div class="col-md-6">
                        <label for="movResponsavel" class="form-label">Responsável</label>
                        <input id="movResponsavel" name="responsavel" type="text" class="form-control nav-enter" placeholder="Ex.: NICOLE, ARTHUR">
                    </div>
                    <div class="col-md-6">
                        <label for="movMotivoPendencia" class="form-label">Motivo Pendência</label>
                        <input id="movMotivoPendencia" name="motivoPendencia" type="text" class="form-control nav-enter" placeholder="Ex.: CUPOM_PENDENTE">
                    </div>
                    <div class="col-12">
                        <label for="movObservacao" class="form-label">Observação</label>
                        <textarea id="movObservacao" name="observacao" rows="2" class="form-control"></textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" id="btnLimparMovimentacao" class="btn btn-secondary">Limpar</button>
                    <button type="submit" id="btnSalvarMovimentacao" class="btn btn-primary">Salvar</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Modal Inserir Foto -->
    <div class="modal fade" id="modalFoto" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog">
            <form id="formFoto" class="modal-content" enctype="multipart/form-data">
                <div class="modal-header">
                    <h5 class="modal-title" id="tituloModalFoto">Inserir Foto — Nota <span id="fotoNotaLabel"></span></h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
                </div>
                <div class="modal-body">
                    <input type="hidden" id="fotoIdNota" name="idNota">
                    <input type="hidden" name="acao" value="upload_foto">
                    <div class="mb-3">
                        <label for="fotoCategoria" class="form-label">Categoria</label>
                        <select id="fotoCategoria" name="categoria" class="form-select">
                            <option value="CROSS_DOCKING">Cross Docking (volume / etiqueta)</option>
                            <option value="CUPOM_FISCAL">Cupom Fiscal / Comprovante</option>
                            <option value="LANCAMENTO">Conferência / Lançamento</option>
                        </select>
                    </div>
                    <div class="mb-2">
                        <label for="fotoArquivo" class="form-label">Arquivo ou Câmera</label>
                        <input id="fotoArquivo" name="foto" type="file" accept="image/*" capture="environment" class="form-control" required>
                    </div>
                    <div class="text-center mt-3">
                        <img id="previewFoto" src="" alt="Prévia da foto" class="img-fluid rounded border d-none recebimento-preview-img">
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Fechar</button>
                    <button type="submit" class="btn btn-success">Salvar Foto</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Modal de Alerta (ModalService) -->
    <div class="modal fade" id="alertModal" tabindex="-1" data-bs-backdrop="static" data-bs-keyboard="false">
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content-custom" id="alertBox">
                <h3 id="alertTitle"></h3>
                <p id="alertMessage"></p>
                <div class="modal-buttons">
                    <button type="button" class="btn-confirmar" id="alertOkBtn">OK</button>
                </div>
            </div>
        </div>
    </div>

    <!-- Modal de Confirmação (ModalService) -->
    <div class="modal fade" id="confirmModal" tabindex="-1" data-bs-backdrop="static" data-bs-keyboard="false">
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content" style="background: transparent; border: none; box-shadow: none;">
                <div class="modal-content-custom" id="confirmBox">
                    <h3 id="confirmTitle"></h3>
                    <p id="confirmMessage"></p>
                    <div class="modal-buttons">
                        <button type="button" class="btn-cancelar" id="confirmCancelBtn">Cancelar</button>
                        <button type="button" class="btn-confirmar" id="confirmOkBtn">Confirmar</button>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <script src="<%=ctx%>/assets/js/global-branding.js" defer></script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
    <script src="<%=ctx%>/assets/js/modal-service.js"></script>
    <script src="<%=ctx%>/assets/js/menu.js"></script>
    <script src="<%=ctx%>/assets/js/controle-recebimento.js"></script>
</body>
</html>
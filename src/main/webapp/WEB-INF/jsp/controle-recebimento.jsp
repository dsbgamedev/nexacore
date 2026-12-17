<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<%
    String ctx = request.getContextPath();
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
<body class="nexacore-layout" data-app-context-path="<%=ctx%>" data-id-filial="${empty sessionScope.idFilialAtiva ? 6 : sessionScope.idFilialAtiva}">
    <jsp:include page="/WEB-INF/jsp/layout/sidebar.jsp" />

    <main id="main-content" class="nexacore-main">
        <jsp:include page="/WEB-INF/jsp/layout/topbar.jsp" />

        <div class="container-fluid py-4">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                <div>
                    <h4 class="mb-1 fw-bold">Controle de Recebimento</h4>
                    <small class="text-muted">Notas recebidas, emitidas, pendências de cupom e Cross Docking</small>
                </div>
                <button type="button" class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#modalNovaMov">
                    <i class="bi bi-plus-lg me-1"></i> Nova Movimentação
                </button>
            </div>

            <!-- Cards de resumo -->
            <div class="row g-3 mb-4 recebimento-resumo-grid">
                <div class="col-sm-6 col-xl-3">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Registros Filtrados</div>
                            <div id="resumoQtd" class="recebimento-resumo-valor mt-1">0</div>
                        </div>
                    </div>
                </div>
                <div class="col-sm-6 col-xl-3">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Valor Total (R$)</div>
                            <div id="resumoValor" class="recebimento-resumo-valor mt-1">R$ 0,00</div>
                        </div>
                    </div>
                </div>
                <div class="col-sm-6 col-xl-3">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Concluídos (OK)</div>
                            <div id="resumoOk" class="recebimento-resumo-valor text-success mt-1">0</div>
                        </div>
                    </div>
                </div>
                <div class="col-sm-6 col-xl-3">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Pendentes</div>
                            <div id="resumoPendente" class="recebimento-resumo-valor text-warning mt-1">0</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Filtros -->
            <div class="card shadow-sm mb-4">
                <div class="card-body row g-2 align-items-end">
                    <div class="col-md-3">
                        <label for="filtroTipo" class="form-label small fw-semibold">Tipo de Movimentação</label>
                        <select id="filtroTipo" class="form-select form-select-sm">
                            <option value="TODOS">Todos os tipos</option>
                            <option value="COMPRA_SEM_CROSS">Compra s/ Cross</option>
                            <option value="COMPRA_COM_CROSS">Compra c/ Cross</option>
                            <option value="PEDIDO_CROSS_EMITIDO">Pedido Cross "VGE" Emitido</option>
                            <option value="TRANSF_CGE">Transferência Recebida (CGE)</option>
                            <option value="TRANSF_VENDAS">Transferência Recebida (Vendas)</option>
                            <option value="DEV_RECEBIDA">Devolução Recebida</option>
                            <option value="DEV_EMITIDA">Devolução Emitida</option>
                            <option value="GARANTIA_RECEBIDA">Garantia Recebida</option>
                            <option value="GARANTIA_EMITIDA">Garantia Emitida</option>
                        </select>
                    </div>
                    <div class="col-md-2">
                        <label for="filtroStatus" class="form-label small fw-semibold">Status</label>
                        <select id="filtroStatus" class="form-select form-select-sm">
                            <option value="TODOS">Todos</option>
                            <option value="PENDENTE">Pendente</option>
                            <option value="OK">OK</option>
                        </select>
                    </div>
                    <div class="col-md-4">
                        <label for="filtroBusca" class="form-label small fw-semibold">Buscar NF, Pedido ou Parceiro</label>
                        <input id="filtroBusca" type="text" class="form-control form-control-sm" placeholder="Ex.: 648376, 2815675, BASTON...">
                    </div>
                    <div class="col-md-3 d-flex gap-2">
                        <button id="btnFiltrar" type="button" class="btn btn-dark btn-sm w-100">Filtrar</button>
                        <button id="btnLimpar" type="button" class="btn btn-outline-secondary btn-sm">Limpar</button>
                    </div>
                </div>
            </div>

            <!-- Tabela -->
            <div class="card shadow-sm">
                <div class="table-responsive">
                    <table class="table table-hover align-middle mb-0 recebimento-tabela">
                        <thead class="table-light">
                            <tr>
                                <th>Tipo</th>
                                <th>Parceiro</th>
                                <th>Nº Nota</th>
                                <th>Pedido Cross</th>
                                <th>Lançamento</th>
                                <th class="text-end">Qtd</th>
                                <th class="text-end">Valor (R$)</th>
                                <th>Responsável</th>
                                <th>Status</th>
                                <th>Fotos</th>
                                <th class="text-end">Ações</th>
                            </tr>
                        </thead>
                        <tbody id="corpoTabela">
                            <tr>
                                <td colspan="11" class="text-center py-4 text-muted">Carregando registros...</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <jsp:include page="/WEB-INF/jsp/layout/footer.jsp" />
    </main>

    <!-- Modal Nova Movimentação -->
    <div class="modal fade" id="modalNovaMov" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg">
            <form id="formNovaMov" class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Nova Movimentação</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                </div>
                <div class="modal-body row g-3">
                    <div class="col-md-6">
                        <label class="form-label">Tipo de Movimentação</label>
                        <select name="tipoMovimentacao" class="form-select" required>
                            <option value="COMPRA_SEM_CROSS">Compra s/ Cross</option>
                            <option value="COMPRA_COM_CROSS">Compra c/ Cross</option>
                            <option value="PEDIDO_CROSS_EMITIDO">Pedido Cross "VGE" Emitido</option>
                            <option value="TRANSF_CGE">Transferência Recebida (CGE)</option>
                            <option value="TRANSF_VENDAS">Transferência Recebida (Vendas)</option>
                            <option value="DEV_RECEBIDA">Devolução Recebida</option>
                            <option value="DEV_EMITIDA">Devolução Emitida</option>
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label class="form-label">Direção</label>
                        <select name="direcao" class="form-select" required>
                            <option value="RECEBIDA">RECEBIDA</option>
                            <option value="EMITIDA">EMITIDA</option>
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label class="form-label">Status Inicial</label>
                        <select name="statusEntrada" class="form-select">
                            <option value="OK">OK</option>
                            <option value="PENDENTE">PENDENTE</option>
                        </select>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Fornecedor / Cliente</label>
                        <input name="parceiroNome" type="text" class="form-control" placeholder="Ex.: BASTON, SKF...">
                    </div>
                    <div class="col-md-3">
                        <label class="form-label">Nº Nota</label>
                        <input name="numeroNota" type="text" class="form-control">
                    </div>
                    <div class="col-md-3">
                        <label class="form-label">Pedido Cross</label>
                        <input name="pedidoCross" type="text" class="form-control">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Data Lançamento</label>
                        <input name="dataLancamento" type="date" class="form-control">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Qtd. Itens</label>
                        <input name="qtdItens" type="number" step="0.01" class="form-control" value="1">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Valor Total (R$)</label>
                        <input name="valorTotal" type="number" step="0.01" class="form-control" value="0.00">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Responsável</label>
                        <input name="responsavel" type="text" class="form-control" placeholder="Ex.: NICOLE, ARTHUR">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Motivo Pendência</label>
                        <input name="motivoPendencia" type="text" class="form-control" placeholder="Ex.: CUPOM_PENDENTE">
                    </div>
                    <div class="col-12">
                        <label class="form-label">Observação</label>
                        <textarea name="observacao" rows="2" class="form-control"></textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-primary">Salvar</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Modal Inserir Foto -->
    <div class="modal fade" id="modalFoto" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog">
            <form id="formFoto" class="modal-content" enctype="multipart/form-data">
                <div class="modal-header">
                    <h5 class="modal-title">Inserir Foto — Nota <span id="fotoNotaLabel"></span></h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                </div>
                <div class="modal-body">
                    <input type="hidden" id="fotoIdNota" name="idNota">
                    <div class="mb-3">
                        <label class="form-label">Categoria</label>
                        <select name="categoria" class="form-select">
                            <option value="CROSS_DOCKING">Cross Docking (volume / etiqueta)</option>
                            <option value="CUPOM_FISCAL">Cupom Fiscal / Comprovante</option>
                            <option value="LANCAMENTO">Conferência / Lançamento</option>
                        </select>
                    </div>
                    <div class="mb-2">
                        <label class="form-label">Arquivo ou Câmera</label>
                        <input id="inputFoto" name="foto" type="file" accept="image/*" capture="environment" class="form-control" required>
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

    <script src="<%=ctx%>/assets/js/global-branding.js" defer></script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
    <script src="<%=ctx%>/assets/js/menu.js"></script>
    <script src="<%=ctx%>/assets/js/controle-recebimento.js"></script>
</body>
</html>
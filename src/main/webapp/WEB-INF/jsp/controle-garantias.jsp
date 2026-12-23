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
    Object filialSessao = session.getAttribute("idFilialAtiva");
    String filialInicial = filialSessao != null ? String.valueOf(filialSessao) : "6";
%>
<c:if test="${empty sessionScope.usuarioLogado}">
    <c:redirect url="${pageContext.request.contextPath}/LoginServlet?message=session_expired"/>
</c:if>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>NexaCore - Controle de Garantias</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css" rel="stylesheet">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/global.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/layout.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/menu.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/controle-garantias.css">
    <style>
        .sla-select-urgente { background-color: #dc3545; color: #fff; border-color: #dc3545; font-weight: 600; }
        .sla-select-sem-data { background-color: #ffc107; color: #212529; border-color: #ffc107; font-weight: 600; }
        .sla-select-concluido { background-color: #198754; color: #fff; border-color: #198754; font-weight: 600; }
        .sla-select-no-prazo { background-color: #0d6efd; color: #fff; border-color: #0d6efd; font-weight: 600; }
    </style>
</head>
<body class="nexacore-layout"
      data-app-context-path="<%=ctx%>"
      data-id-filial="${empty sessionScope.idFilialAtiva ? 6 : sessionScope.idFilialAtiva}"
      data-usuario-logado="<%=loginUsuarioAtual != null ? loginUsuarioAtual : ""%>">
    <jsp:include page="/WEB-INF/jsp/layout/sidebar.jsp" />

    <main id="main-content" class="nexacore-main">
        <jsp:include page="/WEB-INF/jsp/layout/topbar.jsp" />

        <div class="container-fluid py-4">
            <!-- Cabeçalho -->
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                <div>
                    <h4 class="mb-1 fw-bold">Controle de Garantias</h4>
                    <small class="text-muted">Etapas dinâmicas, Planejamento integrado, SLA automático e histórico de cobranças</small>
                </div>
                <div class="d-flex flex-wrap align-items-center gap-2">
                    <a href="<%=ctx%>/DashboardGarantiaServlet" class="btn btn-outline-secondary d-flex align-items-center gap-1">
                        <i class="bi bi-graph-up-arrow"></i> Dashboard
                    </a>
                    <a href="<%=ctx%>/ControleRecebimentoServlet" class="btn btn-outline-secondary d-flex align-items-center gap-1">
                        <i class="bi bi-box-arrow-in-down"></i> Recebimento
                    </a>
                    <button type="button" id="btnNovaGarantia" class="btn btn-primary d-flex align-items-center gap-1">
                        <i class="bi bi-plus-lg"></i> Nova Garantia
                    </button>
                </div>
            </div>

            <!-- Filtros -->
            <div class="card shadow-sm mb-4">
                <div class="card-body row g-2 align-items-end">
                    <div class="col-md-3">
                        <label for="filtroEtapa" class="form-label small fw-semibold">Etapa Atual</label>
                        <select class="form-select form-select-sm" id="filtroEtapa">
                            <option value="">Todas as etapas</option>
                        </select>
                    </div>
                    <div class="col-md-2">
                        <label for="filtroSla" class="form-label small fw-semibold">SLA</label>
                        <select class="form-select form-select-sm" id="filtroSla">
                            <option value="TODOS">Todos</option>
                            <option value="ATIVOS">Ativos</option>
                            <option value="URGENTE_15" class="text-danger fw-semibold">Urgente +15 dias</option>
                            <option value="RECUSADO" class="text-danger fw-semibold">Recusado / Cancelado</option>
                            <option value="SEM_DATA" class="text-warning fw-semibold">Sem data</option>
                            <option value="CONCLUIDO" class="text-success fw-semibold">Concluído</option>
                        </select>
                    </div>
                    <div class="col-md-5">
                        <label for="filtroBusca" class="form-label small fw-semibold">Buscar (Fornecedor, Cliente, NF/Ticket, Plan.)</label>
                        <input type="text" class="form-control form-control-sm" id="filtroBusca" placeholder="Ex.: NAKATA, 160576, CM...">
                    </div>
                    <div class="col-md-2 d-flex gap-2">
                        <button type="button" class="btn btn-dark btn-sm w-100" id="btnFiltrar">Filtrar</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm" id="btnLimparFiltros">Limpar</button>
                    </div>
                </div>
            </div>

            <!-- Tabela -->
            <div class="card shadow-sm">
                <div class="table-responsive">
                    <div class="card-footer bg-white d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 px-3">
                        <div id="resumoTabela" class="small text-muted">Carregando...</div>
                    </div>
                    <table class="table table-hover align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th class="gar-sortable" data-sort="id">ID <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="planejamento">Planej. <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="fornecedor">Fornecedor <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="cliente">Cliente <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="nfTicket">NF / Ticket <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="etapa">Etapa Atual <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="statusAtual">Status Atual <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="ultimaAtualizacao">Últ. Atualização <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="diasSemAtualizacao">Dias <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="sla">SLA <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="responsavel">Responsável <i class="bi bi-arrow-down-up"></i></th>
                                <th class="text-end">Ações</th>
                            </tr>
                        </thead>
                        <tbody id="tbodyGarantias">
                            <tr>
                                <td colspan="12" class="text-center py-4 text-muted">Carregando registros...</td>
                            </tr>
                        </tbody>
                    </table>
                    <div class="card-footer bg-white d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 px-3">
	                    <small id="ctrlPaginacaoInfo" class="text-muted">Página 1 de 1</small>
	                    <div class="btn-group btn-group-sm" role="group" aria-label="Paginação">
	                        <button type="button" class="btn btn-outline-secondary" id="btnCtrlPagAnterior" disabled>Anterior</button>
	                        <button type="button" class="btn btn-outline-secondary" id="btnCtrlPagProxima" disabled>Próxima</button>
                   		</div>
                   </div>
                </div>
            </div>
        </div>

        <jsp:include page="/WEB-INF/jsp/layout/footer.jsp" />
    </main>

    <!-- Modal Cadastro / Edição -->
    <div class="modal fade" id="modalGarantia" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg">
            <form id="formGarantia" class="modal-content" novalidate>
                <input type="hidden" id="garId" name="id" value="">
                <input type="hidden" id="garAcao" name="acao" value="criar">

                <div class="modal-header">
                    <h5 class="modal-title" id="modalGarantiaTitulo">Nova Garantia</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
                </div>
                <div class="modal-body row g-3">
                    <div class="col-md-4">
                        <label class="form-label" for="garPlanejamento">Planejamento <span class="text-danger">*</span></label>
                        <select class="form-select nav-enter" id="garPlanejamento" name="idPlanejamento" required>
                            <option value="">Selecione...</option>
                        </select>
                    </div>
                    <div class="col-md-5">
                        <label class="form-label" for="garEtapa">Etapa Atual <span class="text-danger">*</span></label>
                        <select class="form-select nav-enter" id="garEtapa" name="idEtapa" required>
                            <option value="">Selecione...</option>
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label class="form-label" for="garNumeroRef">Nº Ref. Planilha</label>
                        <input type="number" class="form-control nav-enter" id="garNumeroRef" name="numeroRef">
                    </div>

                    <div class="col-md-6">
                        <label class="form-label" for="garFornecedor">Fornecedor <span class="text-danger">*</span></label>
                        <input type="text" class="form-control nav-enter" id="garFornecedor" name="fornecedor" required>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label" for="garCliente">Cliente</label>
                        <input type="text" class="form-control nav-enter" id="garCliente" name="cliente">
                    </div>

                    <div class="col-md-6">
                        <label class="form-label" for="garNfTicket">NF / Ticket <span class="text-danger">*</span></label>
                        <input type="text" class="form-control nav-enter" id="garNfTicket" name="nfTicket" required>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label" for="garSla">SLA</label>
                        <select class="form-select nav-enter" id="garSla" name="codigoSla">
                            <option value="">Automático (pela data/etapa)</option>
                            <option value="URGENTE_15" data-cor="#dc3545" class="text-danger fw-semibold">Urgente +15 dias</option>
                            <option value="RECUSADO" data-cor="#dc3545" class="text-danger fw-semibold">Recusado / Cancelado</option>
                            <option value="SEM_DATA" data-cor="#ffc107" class="text-warning fw-semibold">Sem data</option>
                            <option value="CONCLUIDO" data-cor="#198754" class="text-success fw-semibold">Concluído</option>
                            <option value="NO_PRAZO" data-cor="#0d6efd" class="text-primary fw-semibold">No prazo</option>
                        </select>
                    </div>

                    <div class="col-md-4">
                        <label class="form-label" for="garDataEntrega">Data Entrega</label>
                        <input type="date" class="form-control nav-enter" id="garDataEntrega" name="dataEntrega">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label" for="garUltimaAtualizacao">Última Atualização</label>
                        <input type="date" class="form-control nav-enter" id="garUltimaAtualizacao" name="ultimaAtualizacao">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label" for="garResponsavel">Responsável</label>
                        <input type="text" class="form-control nav-enter" id="garResponsavel" name="responsavel">
                    </div>

                    <div class="col-md-6">
                        <label class="form-label" for="garProximaAcao">Próxima Ação</label>
                        <input type="text" class="form-control nav-enter" id="garProximaAcao" name="proximaAcao" placeholder="Ex.: Cobrar parecer do fornecedor">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label" for="garTipoEncerramento">Tipo de Encerramento</label>
                        <input type="text" class="form-control nav-enter" id="garTipoEncerramento" name="tipoEncerramento" placeholder="Ex.: CREDITO, DEPOSITO, TROCA">
                    </div>

                    <div class="col-12">
                        <label class="form-label" for="garStatusAtual">Status Atual</label>
                        <textarea class="form-control" id="garStatusAtual" name="statusAtual" rows="2"></textarea>
                    </div>

                    <div class="col-12">
                        <label class="form-label" for="garObservacaoFixa">Observação Fixa / Regra do Fornecedor</label>
                        <textarea class="form-control" id="garObservacaoFixa" name="observacaoFixa" rows="2"></textarea>
                    </div>

                    <div class="col-12">
                        <label class="form-label" for="garDescricaoCobranca">Registrar Cobrança / Andamento no Histórico</label>
                        <textarea class="form-control" id="garDescricaoCobranca" name="descricaoCobranca" rows="2" placeholder="Opcional ao editar; gravado em garantia_historico"></textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-primary" id="btnSalvarGarantia">Salvar</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Modal Histórico de Cobranças -->
    <div class="modal fade" id="modalHistorico" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title" id="modalHistoricoTitulo">Histórico de Cobranças</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
                </div>
                <div class="modal-body" id="listaHistoricoGarantia"></div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Fechar</button>
                </div>
            </div>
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

    <script src="<%=ctx%>/assets/js/global-branding.js" defer></script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
    <script src="<%=ctx%>/assets/js/modal-service.js"></script>
    <script src="<%=ctx%>/assets/js/menu.js"></script>
    <script src="<%=ctx%>/assets/js/controle-garantias.js"></script>
</body>
</html>
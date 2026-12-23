package controller;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonSerializer;
import dao.GarantiaDAO;
import dao.GarantiaEtapaDAO;
import dao.GarantiaSlaDAO;
import dao.PlanejamentoDAO;
import dao.RelatorioRecebimentoDAO;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import model.Filial;
import model.GarantiaEtapa;
import model.GarantiaHistorico;
import model.GarantiaProcesso;
import model.GarantiaSla;
import model.Planejamento;
import model.Usuario;

import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@WebServlet(urlPatterns = {"/GarantiaServlet", "/api/garantias"})
public class GarantiaServlet extends HttpServlet {

    private final GarantiaDAO garantiaDAO = new GarantiaDAO();
    private final GarantiaEtapaDAO etapaDAO = new GarantiaEtapaDAO();
    private final GarantiaSlaDAO slaDAO = new GarantiaSlaDAO();
    private final PlanejamentoDAO planejamentoDAO = new PlanejamentoDAO();
    private final RelatorioRecebimentoDAO relatorioDAO = new RelatorioRecebimentoDAO();

    private final Gson gson = new GsonBuilder()
            .registerTypeAdapter(LocalDate.class, (JsonSerializer<LocalDate>) (src, typeOfSrc, ctx) ->
                    src == null ? null : ctx.serialize(src.toString()))
            .registerTypeAdapter(LocalDateTime.class, (JsonSerializer<LocalDateTime>) (src, typeOfSrc, ctx) ->
                    src == null ? null : ctx.serialize(src.toString()))
            .create();

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        HttpSession session = req.getSession(false);
        Usuario usuario = session != null ? (Usuario) session.getAttribute("usuarioLogado") : null;

        String path = req.getServletPath();
        if ("/GarantiaServlet".equals(path)) {
            if (usuario == null) {
                resp.sendRedirect(req.getContextPath() + "/LoginServlet?message=session_expired");
                return;
            }
            req.getRequestDispatcher("/WEB-INF/jsp/controle-garantias.jsp").forward(req, resp);
            return;
        }

        resp.setContentType("application/json; charset=UTF-8");
        if (usuario == null) {
            resp.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Sessão expirada ou não autenticado.")));
            return;
        }

        String acao = trimToNull(req.getParameter("acao"));

        try {
            if ("opcoes".equalsIgnoreCase(acao)) {
                List<GarantiaEtapa> etapas = etapaDAO.listarAtivas();
                List<Planejamento> planejamentos = planejamentoDAO.listarAtivos();
                List<GarantiaSla> slas = slaDAO.listarAtivos();
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("etapas", etapas);
                payload.put("planejamentos", planejamentos);
                payload.put("slas", slas);
                resp.getWriter().write(gson.toJson(payload));
                return;
            }

            Set<Integer> permitidas = carregarIdsFiliaisPermitidas(usuario);

            if ("contadores".equalsIgnoreCase(acao)) {
                Integer idFilial = resolverIdFilialAutorizado(req, session, usuario, permitidas);
                if (idFilial == null) {
                    resp.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    resp.getWriter().write(gson.toJson(Map.of("erro", "Sem permissão para consultar esta filial.")));
                    return;
                }
                Map<String, Integer> contadores = garantiaDAO.obterContadoresSino(idFilial);
                resp.getWriter().write(gson.toJson(contadores));
                return;
            }

            if ("historico".equalsIgnoreCase(acao)) {
                long idGarantia = parseLongOrZero(req.getParameter("idGarantia"));
                if (idGarantia <= 0) {
                    resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                    resp.getWriter().write(gson.toJson(Map.of("erro", "ID da garantia inválido.")));
                    return;
                }
                GarantiaProcesso processo = garantiaDAO.buscarPorId(idGarantia);
                if (processo == null) {
                    resp.setStatus(HttpServletResponse.SC_NOT_FOUND);
                    resp.getWriter().write(gson.toJson(Map.of("erro", "Garantia não encontrada.")));
                    return;
                }
                if (!isFilialAutorizada(processo.getIdFilial(), usuario, permitidas)) {
                    resp.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    resp.getWriter().write(gson.toJson(Map.of("erro", "Sem permissão para acessar o histórico desta filial.")));
                    return;
                }
                List<GarantiaHistorico> historico = garantiaDAO.listarHistorico(idGarantia);
                resp.getWriter().write(gson.toJson(historico));
                return;
            }

            Integer idFilial = resolverIdFilialAutorizado(req, session, usuario, permitidas);
            if (idFilial == null) {
                resp.setStatus(HttpServletResponse.SC_FORBIDDEN);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Sem permissão para consultar esta filial.")));
                return;
            }
            Integer idEtapa = parseIntegerOrNull(req.getParameter("idEtapa"));
            String sla = trimToNull(req.getParameter("sla"));
            String busca = trimToNull(req.getParameter("busca"));

            List<GarantiaProcesso> lista = garantiaDAO.listar(idFilial, idEtapa, sla, busca);
            resp.getWriter().write(gson.toJson(lista));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        req.setCharacterEncoding("UTF-8");
        resp.setContentType("application/json; charset=UTF-8");

        HttpSession session = req.getSession(false);
        Usuario usuario = session != null ? (Usuario) session.getAttribute("usuarioLogado") : null;
        if (usuario == null) {
            resp.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Sessão expirada ou não autenticado.")));
            return;
        }

        String acao = trimToNull(req.getParameter("acao"));
        if (acao == null) {
            acao = "criar";
        }

        try {
            if ("excluir".equalsIgnoreCase(acao) || "cancelar".equalsIgnoreCase(acao)) {
                handleCancelar(req, resp, session, usuario);
                return;
            }
            if ("concluir".equalsIgnoreCase(acao)) {
                handleConcluir(req, resp, session, usuario);
                return;
            }

            boolean edicao = "editar".equalsIgnoreCase(acao);
            handleSalvar(req, resp, session, usuario, edicao);
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }

    private void handleSalvar(HttpServletRequest req, HttpServletResponse resp, HttpSession session, Usuario usuario, boolean edicao) throws Exception {
        String fornecedor = trimToNull(req.getParameter("fornecedor"));
        String nfTicket = trimToNull(req.getParameter("nfTicket"));
        if (fornecedor == null || nfTicket == null) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Fornecedor e NF / Ticket são obrigatórios.")));
            return;
        }

        Integer idPlanejamento = parseIntegerOrNull(req.getParameter("idPlanejamento"));
        if (idPlanejamento == null || idPlanejamento <= 0) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Planejamento é obrigatório.")));
            return;
        }

        Integer idEtapa = parseIntegerOrNull(req.getParameter("idEtapa"));
        List<GarantiaEtapa> etapasAtivas = etapaDAO.listarAtivas();
        GarantiaEtapa etapaEscolhida = resolverEtapa(etapasAtivas, idEtapa);
        if (etapaEscolhida == null) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Etapa atual é obrigatória.")));
            return;
        }

        Set<Integer> permitidas = carregarIdsFiliaisPermitidas(usuario);
        Integer idFilial = resolverIdFilialAutorizado(req, session, usuario, permitidas);
        if (idFilial == null) {
            resp.setStatus(HttpServletResponse.SC_FORBIDDEN);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Sem permissão para operar nesta filial.")));
            return;
        }

        long idEdicao = parseLongOrZero(req.getParameter("id"));
        if (idEdicao <= 0) {
            idEdicao = parseLongOrZero(req.getParameter("idGarantia"));
        }

        GarantiaProcesso atual = null;
        if (edicao) {
            if (idEdicao <= 0) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(Map.of("erro", "ID da garantia inválido para edição.")));
                return;
            }
            atual = garantiaDAO.buscarPorId(idEdicao);
            if (atual == null) {
                resp.setStatus(HttpServletResponse.SC_NOT_FOUND);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Processo de garantia não encontrado.")));
                return;
            }
            if (!isFilialAutorizada(atual.getIdFilial(), usuario, permitidas)) {
                resp.setStatus(HttpServletResponse.SC_FORBIDDEN);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Sem permissão para alterar garantia de outra filial.")));
                return;
            }
            if (estaBloqueado(atual)) {
                resp.setStatus(HttpServletResponse.SC_CONFLICT);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Processos concluídos, recusados ou cancelados não podem ser alterados.")));
                return;
            }
            idFilial = atual.getIdFilial();
        }

        String codigoSla = trimToNull(req.getParameter("codigoSla"));
        Integer idSla = codigoSla != null ? garantiaDAO.buscarIdSlaPorCodigo(codigoSla) : null;

        String responsavel = trimToNull(req.getParameter("responsavel"));
        if (responsavel == null) {
            responsavel = obterUsuarioSessao(usuario);
        }

        LocalDate dataEntrega = parseLocalDateOrNull(req.getParameter("dataEntrega"));
        LocalDate ultimaAtualizacao = parseLocalDateOrNull(req.getParameter("ultimaAtualizacao"));
        if (ultimaAtualizacao == null && !edicao) {
            ultimaAtualizacao = LocalDate.now();
        }

        String codEtapaEscolhida = etapaEscolhida.getCodigo() != null
                ? etapaEscolhida.getCodigo().trim().toUpperCase()
                : "";

        String tipoEncerramento = trimToNull(req.getParameter("tipoEncerramento"));
        if (Boolean.TRUE.equals(etapaEscolhida.getFinalizadora()) && tipoEncerramento == null) {
            tipoEncerramento = "RECUSADO".equals(codEtapaEscolhida) ? "RECUSADO" : "CONCLUIDO";
        } else if (!Boolean.TRUE.equals(etapaEscolhida.getFinalizadora())
                && (codigoSla == null || !"CONCLUIDO".equalsIgnoreCase(codigoSla))
                && "CONCLUIDO".equalsIgnoreCase(tipoEncerramento)) {
            tipoEncerramento = null;
        }

        GarantiaProcesso g = new GarantiaProcesso();
        g.setIdFilial(idFilial);
        g.setNumeroRef(parseIntegerOrNull(req.getParameter("numeroRef")));
        g.setIdPlanejamento(idPlanejamento);
        g.setIdEtapa(etapaEscolhida.getId());
        g.setEtapa(etapaEscolhida);
        g.setEtapaAtual(etapaEscolhida.getDescricao());
        g.setIdSla(idSla);
        g.setCodigoSla(codigoSla);
        g.setFornecedor(fornecedor);
        g.setCliente(trimToNull(req.getParameter("cliente")));
        g.setNfTicket(nfTicket);
        g.setStatusAtual(trimToNull(req.getParameter("statusAtual")));
        g.setProximaAcao(trimToNull(req.getParameter("proximaAcao")));
        g.setResponsavel(responsavel);
        g.setDataEntrega(dataEntrega);
        g.setUltimaAtualizacao(ultimaAtualizacao);
        g.setTipoEncerramento(tipoEncerramento);
        g.setSituacaoRegistro(atual != null && atual.getSituacaoRegistro() != null
                ? atual.getSituacaoRegistro()
                : "VALIDO");
        g.setObservacaoFixa(trimToNull(req.getParameter("observacaoFixa")));

        String cobranca = trimToNull(req.getParameter("descricaoCobranca"));
        if (cobranca == null && !edicao && g.getStatusAtual() != null) {
            cobranca = "Abertura do processo — " + g.getStatusAtual();
        }

        if (edicao) {
            g.setId(idEdicao);
            boolean ok = garantiaDAO.atualizar(g, cobranca);
            resp.getWriter().write(gson.toJson(Map.of(
                    "ok", ok,
                    "id", idEdicao,
                    "mensagem", ok ? "Garantia atualizada com sucesso." : "Nenhuma alteração aplicada."
            )));
        } else {
            long novoId = garantiaDAO.inserir(g, cobranca);
            resp.getWriter().write(gson.toJson(Map.of(
                    "ok", novoId > 0,
                    "id", novoId,
                    "mensagem", "Garantia cadastrada com sucesso."
            )));
        }
    }

    private void handleConcluir(HttpServletRequest req, HttpServletResponse resp, HttpSession session, Usuario usuario) throws Exception {
        long id = parseLongOrZero(req.getParameter("idGarantia"));
        if (id <= 0) id = parseLongOrZero(req.getParameter("id"));
        if (id <= 0) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write(gson.toJson(Map.of("erro", "ID da garantia inválido.")));
            return;
        }

        GarantiaProcesso atual = garantiaDAO.buscarPorId(id);
        if (atual == null) {
            resp.setStatus(HttpServletResponse.SC_NOT_FOUND);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Garantia não encontrada.")));
            return;
        }
        Set<Integer> permitidas = carregarIdsFiliaisPermitidas(usuario);
        if (!isFilialAutorizada(atual.getIdFilial(), usuario, permitidas)) {
            resp.setStatus(HttpServletResponse.SC_FORBIDDEN);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Sem permissão para concluir garantia de outra filial.")));
            return;
        }
        if (estaBloqueado(atual)) {
            resp.setStatus(HttpServletResponse.SC_CONFLICT);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Este processo já está encerrado e não pode ser alterado.")));
            return;
        }

        GarantiaEtapa etapaFinal = buscarEtapaFinalizadora(etapaDAO.listarAtivas());
        if (etapaFinal != null) {
            atual.setIdEtapa(etapaFinal.getId());
            atual.setEtapa(etapaFinal);
            atual.setEtapaAtual(etapaFinal.getDescricao());
        } else {
            atual.setEtapaAtual("Concluído");
        }

        atual.setIdSla(null);
        atual.setCodigoSla(null);

        String tipoEncerramento = trimToNull(req.getParameter("tipoEncerramento"));
        atual.setTipoEncerramento(tipoEncerramento != null ? tipoEncerramento : "CONCLUIDO");
        atual.setUltimaAtualizacao(LocalDate.now());
        if (atual.getResponsavel() == null || atual.getResponsavel().isBlank()) {
            atual.setResponsavel(obterUsuarioSessao(usuario));
        }

        String obs = trimToNull(req.getParameter("descricaoCobranca"));
        boolean ok = garantiaDAO.atualizar(atual, obs != null ? obs : "Processo concluído.");
        resp.getWriter().write(gson.toJson(Map.of("ok", ok, "id", id)));
    }

    private void handleCancelar(HttpServletRequest req, HttpServletResponse resp, HttpSession session, Usuario usuario) throws Exception {
        long id = parseLongOrZero(req.getParameter("idGarantia"));
        if (id <= 0) id = parseLongOrZero(req.getParameter("id"));
        if (id <= 0) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write(gson.toJson(Map.of("erro", "ID da garantia inválido.")));
            return;
        }

        GarantiaProcesso atual = garantiaDAO.buscarPorId(id);
        if (atual == null) {
            resp.setStatus(HttpServletResponse.SC_NOT_FOUND);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Garantia não encontrada.")));
            return;
        }
        Set<Integer> permitidas = carregarIdsFiliaisPermitidas(usuario);
        if (!isFilialAutorizada(atual.getIdFilial(), usuario, permitidas)) {
            resp.setStatus(HttpServletResponse.SC_FORBIDDEN);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Sem permissão para cancelar garantia de outra filial.")));
            return;
        }
        if (estaBloqueado(atual)) {
            resp.setStatus(HttpServletResponse.SC_CONFLICT);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Este processo já está encerrado e não pode ser cancelado.")));
            return;
        }

        atual.setSituacaoRegistro("CANCELADO");
        atual.setUltimaAtualizacao(LocalDate.now());
        String motivo = trimToNull(req.getParameter("descricaoCobranca"));
        boolean ok = garantiaDAO.atualizar(atual, motivo != null ? motivo : "Processo cancelado.");
        resp.getWriter().write(gson.toJson(Map.of("ok", ok, "id", id)));
    }

    private boolean estaBloqueado(GarantiaProcesso g) {
        if (g == null) return false;
        String codEtapa = g.getEtapa() != null && g.getEtapa().getCodigo() != null
                ? g.getEtapa().getCodigo().trim().toUpperCase()
                : "";
        String situacao = g.getSituacaoRegistro() != null
                ? g.getSituacaoRegistro().trim().toUpperCase()
                : "";
        return "CONCLUIDO".equals(codEtapa)
                || "RECUSADO".equals(codEtapa)
                || "CANCELADO".equals(situacao);
    }

    private GarantiaEtapa resolverEtapa(List<GarantiaEtapa> etapas, Integer idEtapa) {
        if (idEtapa == null || etapas == null) return null;
        for (GarantiaEtapa e : etapas) {
            if (e.getId() != null && e.getId().equals(idEtapa)) {
                return e;
            }
        }
        return null;
    }

    private GarantiaEtapa buscarEtapaFinalizadora(List<GarantiaEtapa> etapas) {
        if (etapas == null) return null;
        for (GarantiaEtapa e : etapas) {
            if (Boolean.TRUE.equals(e.getFinalizadora()) && "CONCLUIDO".equalsIgnoreCase(e.getCodigo())) {
                return e;
            }
        }
        for (GarantiaEtapa e : etapas) {
            if (Boolean.TRUE.equals(e.getFinalizadora())) {
                return e;
            }
        }
        return null;
    }

    private Set<Integer> carregarIdsFiliaisPermitidas(Usuario usuario) {
        Set<Integer> ids = new LinkedHashSet<>();
        try {
            List<Filial> permitidas = relatorioDAO.listarFiliaisPermitidasUsuario(usuario.getId());
            if (permitidas != null) {
                for (Filial f : permitidas) {
                    if (f.getIdFilial() > 0) ids.add(f.getIdFilial());
                }
            }
        } catch (Exception ignored) {
        }
        if (ids.isEmpty() && usuario.getUnidadeAtivaId() != null && usuario.getUnidadeAtivaId() > 0) {
            ids.add(usuario.getUnidadeAtivaId());
        }
        return ids;
    }

    private boolean isAdmin(Usuario usuario) {
        String p = usuario != null ? usuario.getPerfil() : null;
        return p != null && ("SUPER_ADMINISTRADOR".equalsIgnoreCase(p) || "ADMINISTRADOR".equalsIgnoreCase(p));
    }

    private boolean isFilialAutorizada(int idFilial, Usuario usuario, Set<Integer> permitidas) {
        if (isAdmin(usuario) && permitidas.isEmpty()) {
            return true;
        }
        return permitidas.contains(idFilial);
    }

    private Integer resolverIdFilialAutorizado(HttpServletRequest req, HttpSession session, Usuario usuario, Set<Integer> permitidas) {
        Integer candidato = null;
        String param = trimToNull(req.getParameter("idFilial"));
        if (param != null) {
            candidato = parseIntegerOrNull(param);
        } else if (session != null && session.getAttribute("idFilialAtiva") != null) {
            candidato = parseIntegerOrNull(String.valueOf(session.getAttribute("idFilialAtiva")));
        } else if (usuario.getUnidadeAtivaId() != null) {
            candidato = usuario.getUnidadeAtivaId();
        }

        if (candidato == null || candidato <= 0) {
            return permitidas.isEmpty() ? null : permitidas.iterator().next();
        }
        if (isFilialAutorizada(candidato, usuario, permitidas)) {
            return candidato;
        }
        return null;
    }

    private String obterUsuarioSessao(Usuario usuario) {
        if (usuario != null && usuario.getUsername() != null && !usuario.getUsername().isBlank()) {
            return usuario.getUsername();
        }
        return "SISTEMA";
    }

    private static String trimToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    private static Integer parseIntegerOrNull(String s) {
        String t = trimToNull(s);
        if (t == null) return null;
        try {
            return Integer.parseInt(t);
        } catch (Exception e) {
            return null;
        }
    }

    private static long parseLongOrZero(String s) {
        Long v = parseLongOrNull(s);
        return v != null ? v : 0L;
    }

    private static Long parseLongOrNull(String s) {
        String t = trimToNull(s);
        if (t == null) return null;
        try {
            return Long.parseLong(t);
        } catch (Exception e) {
            return null;
        }
    }

    private static LocalDate parseLocalDateOrNull(String s) {
        String t = trimToNull(s);
        if (t == null) return null;
        try {
            return LocalDate.parse(t.substring(0, Math.min(10, t.length())));
        } catch (Exception e) {
            return null;
        }
    }
}
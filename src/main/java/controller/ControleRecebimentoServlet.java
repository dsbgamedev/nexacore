package controller;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonPrimitive;
import com.google.gson.JsonSerializer;

import dao.ControleRecebimentoDAO;
import dao.PlanejamentoDAO;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.MultipartConfig;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.servlet.http.Part;
import dto.OpcaoRecebimentoDTO;
import model.RecebimentoMovimentacao;
import model.Planejamento;
import model.Usuario;
import util.AuditoriaService;
import util.RecebimentoUtil;
import java.util.List;
import java.util.Map;

import java.io.IOException;
import java.io.InputStream;
import java.lang.reflect.Method;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@WebServlet(urlPatterns = {"/ControleRecebimentoServlet", "/api/controle-recebimento"})
@MultipartConfig(
        fileSizeThreshold = 1024 * 1024,
        maxFileSize = 10 * 1024 * 1024,
        maxRequestSize = 15 * 1024 * 1024
)
public class ControleRecebimentoServlet extends HttpServlet {

    private static final long MAX_FOTO_BYTES = 1024L * 1024L; // 1 MB

    private static final String UPLOAD_DIR = System.getProperty(
            "nexacore.upload.dir",
            System.getProperty("user.home") + "/nexacore-uploads/recebimento"
    );

    private ControleRecebimentoDAO dao;
    private PlanejamentoDAO planejamentoDao;
    private final Gson gson = new GsonBuilder()
            .registerTypeAdapter(LocalDate.class, (JsonSerializer<LocalDate>) (src, typeOfSrc, context) ->
                    src == null ? null : new JsonPrimitive(src.toString()))
            .create();

    @Override
    public void init() throws ServletException {
        this.dao = new ControleRecebimentoDAO();
        this.planejamentoDao = new PlanejamentoDAO();
    }

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        boolean isApi = req.getRequestURI().contains("/api/")
                || "1".equals(req.getParameter("json"))
                || "XMLHttpRequest".equals(req.getHeader("X-Requested-With"))
                || req.getParameter("acao") != null;

        if (!isApi) {
            req.getRequestDispatcher("/WEB-INF/jsp/controle-recebimento.jsp").forward(req, resp);
            return;
        }

        String acao = RecebimentoUtil.trimToNull(req.getParameter("acao"));

        if ("ver_anexo".equalsIgnoreCase(acao)) {
            handleVerAnexo(req, resp);
            return;
        }

        resp.setContentType("application/json; charset=UTF-8");

        if ("opcoes".equalsIgnoreCase(acao)) {
            handleBuscarOpcoes(resp);
            return;
        }

        if ("listar_anexos".equalsIgnoreCase(acao)) {
            long idNota = RecebimentoUtil.parseLongOrZero(req.getParameter("idNota"));

            try {
            	 List<Map<String, Object>> anexos = dao.listarAnexosPorNota(idNota);

                resp.getWriter().write(gson.toJson(anexos));

            } catch (Exception e) {
                resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);

                Map<String, Object> erroMap = new java.util.LinkedHashMap<>();
                erroMap.put("erro", e.getMessage());

                resp.getWriter().write(gson.toJson(erroMap));
            }

            return;
        }

        if ("pendencias".equalsIgnoreCase(acao)) {
            int idFilialPend = resolverIdFilialRequisicao(req);
            try {
                List<RecebimentoMovimentacao> todosFilial = dao.listar(idFilialPend, "TODOS", "TODOS", null);
                List<RecebimentoMovimentacao> pendentes = new java.util.ArrayList<>();
                if (todosFilial != null) {
                    for (RecebimentoMovimentacao item : todosFilial) {
                        String st = item.getStatusCodigo() != null
                                ? item.getStatusCodigo().trim().toUpperCase()
                                : "";
                        if (!"FINALIZADO".equals(st) && !"OK".equals(st) && !"CANCELADO".equals(st)) {
                            pendentes.add(item);
                        }
                    }
                }
                Map<String, Object> payload = new java.util.LinkedHashMap<>();
                payload.put("total", pendentes.size());
                payload.put("itens", pendentes);
                resp.getWriter().write(gson.toJson(payload));
            } catch (Exception e) {
                resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
                Map<String, Object> erroMap = new java.util.LinkedHashMap<>();
                erroMap.put("erro", e.getMessage());
                resp.getWriter().write(gson.toJson(erroMap));
            }
            return;
        }

        int idFilial = resolverIdFilialRequisicao(req);
        String tipo = req.getParameter("tipo");
        String status = req.getParameter("status");
        String busca = req.getParameter("busca");

        try {
            List<RecebimentoMovimentacao> linhas = dao.listar(idFilial, tipo, status, busca);
            resp.getWriter().write(gson.toJson(linhas));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            Map<String, Object> erroMap = new java.util.LinkedHashMap<>();
            erroMap.put("erro", e.getMessage());
            resp.getWriter().write(gson.toJson(erroMap));
        }
    }
    
    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException, ServletException {
        resp.setContentType("application/json; charset=UTF-8");
        String acao = RecebimentoUtil.trimToNull(req.getParameter("acao"));

        if ("upload_foto".equalsIgnoreCase(acao)) {
            handleUploadFoto(req, resp);
            return;
        }
        if ("baixa_pendencia".equalsIgnoreCase(acao)) {
            handleBaixaPendencia(req, resp);
            return;
        }
        if ("finalizar".equalsIgnoreCase(acao)) {
            handleFinalizar(req, resp);
            return;
        }
        if ("excluir".equalsIgnoreCase(acao)) {
            handleExcluir(req, resp);
            return;
        }
        if ("editar".equalsIgnoreCase(acao) || "atualizar".equalsIgnoreCase(acao)) {
            handleSalvarMovimentacao(req, resp, true);
            return;
        }

        handleSalvarMovimentacao(req, resp, false);
    }

    private void handleVerAnexo(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        long idAnexo = RecebimentoUtil.parseLongOrZero(req.getParameter("idAnexo"));
        if (idAnexo <= 0) {
            resp.sendError(HttpServletResponse.SC_BAD_REQUEST, "ID do anexo inválido.");
            return;
        }

        try {
            Map<String, Object> anexo = dao.buscarAnexoPorId(idAnexo);
            if (anexo == null || anexo.get("caminhoArquivo") == null) {
                resp.sendError(HttpServletResponse.SC_NOT_FOUND, "Anexo não encontrado.");
                return;
            }

            Path arquivo = Paths.get(String.valueOf(anexo.get("caminhoArquivo"))).normalize();
            Path baseUpload = Paths.get(UPLOAD_DIR).toAbsolutePath().normalize();
            if (!arquivo.toAbsolutePath().startsWith(baseUpload) || !Files.exists(arquivo)) {
                resp.sendError(HttpServletResponse.SC_NOT_FOUND, "Arquivo não encontrado no disco.");
                return;
            }

            String mime = (String) anexo.get("mimeType");
            if (mime == null || mime.isBlank()) {
                mime = Files.probeContentType(arquivo);
            }
            if (mime == null || mime.isBlank()) {
                mime = "application/octet-stream";
            }

            String nomeArquivo = String.valueOf(anexo.get("nomeArquivo")).replace("\"", "_");
            resp.reset();
            resp.setContentType(mime);
            resp.setHeader("Content-Disposition", "inline; filename=\"" + nomeArquivo + "\"");
            resp.setContentLengthLong(Files.size(arquivo));

            try (InputStream in = Files.newInputStream(arquivo)) {
                in.transferTo(resp.getOutputStream());
            }
            resp.getOutputStream().flush();
        } catch (Exception e) {
            resp.sendError(HttpServletResponse.SC_INTERNAL_SERVER_ERROR, e.getMessage());
        }
    }

    private void handleBuscarOpcoes(HttpServletResponse resp) throws IOException {
        try {
            List<OpcaoRecebimentoDTO> tipos = dao.listarTiposAtivos();
            List<OpcaoRecebimentoDTO> statusList = dao.listarStatusAtivos();
            List<Planejamento> planejamentos = planejamentoDao.listarAtivos();
            resp.getWriter().write(gson.toJson(Map.of(
                    "tipos", tipos,
                    "status", statusList,
                    "planejamentos", planejamentos
            )));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }

    private void handleSalvarMovimentacao(HttpServletRequest req, HttpServletResponse resp, boolean edicao) throws IOException {
        try {
            List<OpcaoRecebimentoDTO> tiposAtivos = dao.listarTiposAtivos();
            List<OpcaoRecebimentoDTO> statusAtivos = dao.listarStatusAtivos();
            List<Planejamento> planejamentosAtivos = planejamentoDao.listarAtivos();

            int idTipo = RecebimentoUtil.parseIntOrDefault(req.getParameter("idTipoMovimentacao"), 0);
            String tipoCodigo = RecebimentoUtil.trimToNull(req.getParameter("tipoMovimentacao"));

            OpcaoRecebimentoDTO tipoEscolhido = resolverTipo(tiposAtivos, idTipo, tipoCodigo);
            if (tipoEscolhido == null) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Tipo de movimentação é obrigatório.")));
                return;
            }

            int idPlanejamento = RecebimentoUtil.parseIntOrDefault(req.getParameter("idPlanejamento"), 0);
            Planejamento planejamentoEscolhido = resolverPlanejamento(planejamentosAtivos, idPlanejamento);
            if (planejamentoEscolhido == null) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Planejamento é obrigatório.")));
                return;
            }

            LocalDate dataEmissao = RecebimentoUtil.parseLocalDateOrNull(req.getParameter("dataEmissao"));
            if (dataEmissao == null) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Data de emissão é obrigatória.")));
                return;
            }

            LocalDate dataRecebida = RecebimentoUtil.parseLocalDateOrNull(req.getParameter("dataRecebida"));
            if (dataRecebida == null) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Data recebida é obrigatória.")));
                return;
            }

            LocalDate dataLanc = RecebimentoUtil.parseLocalDateOrNull(req.getParameter("dataLancamento"));
            if (dataLanc == null) {
                dataLanc = LocalDate.now();
            }

            if (dataRecebida.isBefore(dataEmissao)) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Data recebida não pode ser menor que a data de emissão.")));
                return;
            }
            if (dataEmissao.isAfter(dataLanc)) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Data de emissão não pode ser maior que a data de lançamento.")));
                return;
            }
            if (dataRecebida.isAfter(dataLanc)) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Data recebida não pode ser maior que a data de lançamento.")));
                return;
            }

            String motivo = RecebimentoUtil.trimToNull(req.getParameter("motivoPendencia"));
            int idStatus = RecebimentoUtil.parseIntOrDefault(req.getParameter("idStatusRecebimento"), 0);
            String statusCodigo = RecebimentoUtil.trimToNull(req.getParameter("statusEntrada"));
            if (statusCodigo == null) {
                statusCodigo = RecebimentoUtil.trimToNull(req.getParameter("statusCodigo"));
            }
            if (statusCodigo == null && idStatus == 0) {
                statusCodigo = (motivo != null) ? "PENDENTE" : "FINALIZADO";
            }

            OpcaoRecebimentoDTO statusEscolhido = resolverStatus(statusAtivos, idStatus, statusCodigo);
            if (statusEscolhido == null && !statusAtivos.isEmpty()) {
                statusEscolhido = statusAtivos.get(0);
            }
            if (statusEscolhido == null) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Status do recebimento não encontrado.")));
                return;
            }

            int idFilial = resolverIdFilialRequisicao(req);
            String numeroNota = RecebimentoUtil.trimToNull(req.getParameter("numeroNota"));
            String pedidoCross = RecebimentoUtil.trimToNull(req.getParameter("pedidoCross"));

            long idNotaEdicao = 0L;
            String dadosAnterioresJson = "{}";

            if (edicao) {
                idNotaEdicao = RecebimentoUtil.parseLongOrZero(req.getParameter("idNota"));
                if (idNotaEdicao <= 0) {
                    idNotaEdicao = RecebimentoUtil.parseLongOrZero(req.getParameter("id"));
                }
                if (idNotaEdicao <= 0) {
                    resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                    resp.getWriter().write(gson.toJson(Map.of("erro", "ID da movimentação inválido para edição.")));
                    return;
                }

                RecebimentoMovimentacao atual = dao.buscarPorId(idNotaEdicao);
                if (atual == null) {
                    resp.setStatus(HttpServletResponse.SC_NOT_FOUND);
                    resp.getWriter().write(gson.toJson(Map.of("erro", "Movimentação não encontrada.")));
                    return;
                }
                String stAtual = atual.getStatusCodigo() != null ? atual.getStatusCodigo().trim().toUpperCase() : "";
                if ("FINALIZADO".equals(stAtual) || "OK".equals(stAtual) || "CANCELADO".equals(stAtual)) {
                    resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                    resp.getWriter().write(gson.toJson(Map.of("erro", "Movimentação finalizada ou cancelada não pode ser editada.")));
                    return;
                }
                dadosAnterioresJson = gson.toJson(atual);
                idFilial = atual.getIdFilial();
            }

            if (dao.existeNumeracaoDuplicada(idFilial, numeroNota, pedidoCross, idNotaEdicao)) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(Map.of(
                        "erro", "Já existe movimentação cadastrada com este Nº de Nota ou Pedido Cross nesta filial/matriz."
                )));
                return;
            }

            String usuarioLogado = obterUsuarioSessao(req);
            String responsavelInformado = RecebimentoUtil.trimToNull(req.getParameter("responsavel"));
            String usuarioOperacao = (usuarioLogado != null) ? usuarioLogado : responsavelInformado;

            RecebimentoMovimentacao item = new RecebimentoMovimentacao();
            item.setIdFilial(idFilial);
            item.setOrigemCodigo(RecebimentoUtil.parseIntOrDefault(req.getParameter("origemCodigo"), 151));
            item.setIdTipoMovimentacao(tipoEscolhido.getId());
            item.setTipoCodigo(tipoEscolhido.getCodigo());
            item.setTipoDescricao(tipoEscolhido.getDescricao());
            item.setTipoMovimentacao(tipoEscolhido.getCodigo());

            item.setIdPlanejamento(planejamentoEscolhido.getId());
            item.setPlanejamento(planejamentoEscolhido);

            String direcaoParam = req.getParameter("direcao");
            if (RecebimentoUtil.trimToNull(direcaoParam) == null && tipoEscolhido.getDirecaoPadrao() != null) {
                direcaoParam = tipoEscolhido.getDirecaoPadrao();
            }
            item.setDirecao(RecebimentoUtil.resolverDirecao(direcaoParam, tipoEscolhido.getCodigo()));

            item.setParceiroNome(RecebimentoUtil.trimToNull(req.getParameter("parceiroNome")));
            item.setNumeroNota(numeroNota);
            item.setPedidoCross(pedidoCross);
            item.setDataEmissao(dataEmissao);
            item.setDataRecebida(dataRecebida);
            item.setDataLancamento(dataLanc);

            item.setQtdItens(RecebimentoUtil.parseBigDecimalOrZero(req.getParameter("qtdItens")));
            item.setValorTotal(RecebimentoUtil.parseBigDecimalOrZero(req.getParameter("valorTotal")));
            item.setResponsavel(responsavelInformado != null ? responsavelInformado : usuarioLogado);
            item.setUsuarioOperacao(usuarioOperacao);

            item.setIdStatusRecebimento(statusEscolhido.getId());
            item.setStatusCodigo(statusEscolhido.getCodigo());
            item.setStatusDescricao(statusEscolhido.getDescricao());
            item.setStatusEntrada(statusEscolhido.getCodigo());
            item.setMotivoPendencia(motivo);
            item.setObservacao(RecebimentoUtil.trimToNull(req.getParameter("observacao")));

            if (edicao) {
                item.setId(idNotaEdicao);
                boolean ok = dao.atualizar(item);
                if (ok) {
                    registrarAuditoriaRecebimento(
                            req,
                            "EDITAR",
                            "controle_recebimento_nota",
                            idNotaEdicao,
                            "Edição de movimentação de recebimento (Nota: " + (numeroNota != null ? numeroNota : "-") + ")",
                            dadosAnterioresJson,
                            gson.toJson(item)
                    );
                }
                resp.getWriter().write(gson.toJson(Map.of("ok", ok, "id", idNotaEdicao)));
            } else {
                long novoId = dao.inserir(item);
                if (novoId > 0) {
                    item.setId(novoId);
                    registrarAuditoriaRecebimento(
                            req,
                            "CRIAR",
                            "controle_recebimento_nota",
                            novoId,
                            "Cadastro de nova movimentação de recebimento (Nota: " + (numeroNota != null ? numeroNota : "-") + ")",
                            "{}",
                            gson.toJson(item)
                    );
                }
                resp.getWriter().write(gson.toJson(Map.of("ok", true, "id", novoId)));
            }
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }
    private int resolverIdFilialRequisicao(HttpServletRequest req) {
        String paramFilial = RecebimentoUtil.trimToNull(req.getParameter("idFilial"));
        if (paramFilial != null) {
            int parsed = RecebimentoUtil.parseIntOrDefault(paramFilial, 0);
            if (parsed > 0) {
                return parsed;
            }
        }
        HttpSession session = req.getSession(false);
        if (session != null) {
            Object attr = session.getAttribute("idFilialAtiva");
            if (attr != null) {
                int parsedSessao = RecebimentoUtil.parseIntOrDefault(String.valueOf(attr), 0);
                if (parsedSessao > 0) {
                    return parsedSessao;
                }
            }
        }
        return 6;
    }

    private void handleFinalizar(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        long idNota = RecebimentoUtil.parseLongOrZero(req.getParameter("idNota"));
        if (idNota <= 0) {
            idNota = RecebimentoUtil.parseLongOrZero(req.getParameter("id"));
        }
        String obs = req.getParameter("observacao");
        String usuarioLogado = obterUsuarioSessao(req);

        try {
            RecebimentoMovimentacao anterior = dao.buscarPorId(idNota);
            boolean ok = dao.finalizar(idNota, usuarioLogado, obs);
            if (ok) {
                registrarAuditoriaRecebimento(
                        req,
                        "EDITAR",
                        "controle_recebimento_nota",
                        idNota,
                        "Finalização da movimentação de recebimento",
                        anterior != null ? gson.toJson(anterior) : "{}",
                        "{\"status\":\"FINALIZADO\"}"
                );
            }
            resp.getWriter().write(gson.toJson(Map.of("ok", ok)));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }

    private void handleExcluir(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        long idNota = RecebimentoUtil.parseLongOrZero(req.getParameter("idNota"));
        if (idNota <= 0) {
            idNota = RecebimentoUtil.parseLongOrZero(req.getParameter("id"));
        }

        try {
            RecebimentoMovimentacao anterior = dao.buscarPorId(idNota);
            boolean ok = dao.excluir(idNota);
            if (ok) {
                registrarAuditoriaRecebimento(
                        req,
                        "EXCLUIR",
                        "controle_recebimento_nota",
                        idNota,
                        "Cancelamento / Exclusão lógica da movimentação de recebimento",
                        anterior != null ? gson.toJson(anterior) : "{}",
                        "{\"status\":\"CANCELADO\"}"
                );
            }
            resp.getWriter().write(gson.toJson(Map.of("ok", ok)));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }

    private void handleBaixaPendencia(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        long idNota = RecebimentoUtil.parseLongOrZero(req.getParameter("idNota"));
        String obs = req.getParameter("observacao");
        String usuarioLogado = obterUsuarioSessao(req);

        try {
            RecebimentoMovimentacao anterior = dao.buscarPorId(idNota);
            boolean ok = dao.finalizar(idNota, usuarioLogado, obs != null ? obs : "Baixa de pendência realizada");
            if (ok) {
                registrarAuditoriaRecebimento(
                        req,
                        "EDITAR",
                        "controle_recebimento_nota",
                        idNota,
                        "Baixa de pendência da movimentação de recebimento",
                        anterior != null ? gson.toJson(anterior) : "{}",
                        "{\"status\":\"FINALIZADO\"}"
                );
            }
            resp.getWriter().write(gson.toJson(Map.of("ok", ok)));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }

    private void handleUploadFoto(HttpServletRequest req, HttpServletResponse resp) throws IOException, ServletException {
        long idNota = RecebimentoUtil.parseLongOrZero(req.getParameter("idNota"));
        if (idNota <= 0) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write(gson.toJson(Map.of("erro", "ID da movimentação inválido para anexo.")));
            return;
        }

        try {
            RecebimentoMovimentacao atual = dao.buscarPorId(idNota);
            if (atual == null) {
                resp.setStatus(HttpServletResponse.SC_NOT_FOUND);
                resp.getWriter().write(gson.toJson(Map.of("erro", "Movimentação não encontrada.")));
                return;
            }

            String stAtual = atual.getStatusCodigo() != null ? atual.getStatusCodigo().trim().toUpperCase() : "";
            if ("FINALIZADO".equals(stAtual) || "OK".equals(stAtual) || "CANCELADO".equals(stAtual)) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(Map.of(
                        "erro", "Não é permitido anexar imagem em movimentação finalizada ou cancelada."
                )));
                return;
            }
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
            return;
        }

        String categoria = RecebimentoUtil.trimToNull(req.getParameter("categoria"));
        if (categoria == null) {
            categoria = "LANCAMENTO";
        }

        Part arquivo = req.getPart("foto");
        if (arquivo == null || arquivo.getSize() == 0) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Selecione ou capture uma foto.")));
            return;
        }

        if (arquivo.getSize() > MAX_FOTO_BYTES) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write(gson.toJson(Map.of("erro", "A imagem excede o tamanho máximo permitido de 1 MB.")));
            return;
        }

        String nomeOriginal = Paths.get(arquivo.getSubmittedFileName()).getFileName().toString();
        String nomeSalvo = RecebimentoUtil.gerarNomeArquivoSeguro(nomeOriginal);

        Path pastaDestino = Paths.get(UPLOAD_DIR, String.valueOf(idNota));
        Files.createDirectories(pastaDestino);
        Path destinoFinal = pastaDestino.resolve(nomeSalvo);

        try (InputStream in = arquivo.getInputStream()) {
            Files.copy(in, destinoFinal, StandardCopyOption.REPLACE_EXISTING);
        }

        String usuarioLogado = obterUsuarioSessao(req);
        String enviadoPor = RecebimentoUtil.trimToNull(req.getParameter("enviadoPor"));
        if (enviadoPor == null) {
            enviadoPor = usuarioLogado;
        }

        try {
            dao.registrarAnexo(
                    idNota,
                    categoria,
                    nomeOriginal,
                    destinoFinal.toString(),
                    arquivo.getContentType(),
                    arquivo.getSize(),
                    enviadoPor
            );

            registrarAuditoriaRecebimento(
                    req,
                    "CRIAR",
                    "controle_recebimento_anexo",
                    idNota,
                    "Upload de anexo/foto: " + nomeOriginal + " (" + categoria + ")",
                    "{}",
                    gson.toJson(Map.of("arquivo", nomeOriginal, "categoria", categoria, "tamanhoBytes", arquivo.getSize()))
            );

            resp.getWriter().write(gson.toJson(Map.of("ok", true, "arquivo", nomeOriginal)));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }

    private String obterIpCliente(HttpServletRequest req) {
        String ipCliente = req.getHeader("X-Forwarded-For");
        if (ipCliente == null || ipCliente.isBlank()) {
            ipCliente = req.getRemoteAddr();
        }
        return ipCliente;
    }

    private void registrarAuditoriaRecebimento(HttpServletRequest req,
                                              String acao,
                                              String entidade,
                                              long registroId,
                                              String descricao,
                                              String dadosAnterioresJson,
                                              String dadosNovosJson) {
        try {
            HttpSession session = req.getSession(false);
            Usuario usuarioObj = (session != null && session.getAttribute("usuarioLogado") instanceof Usuario)
                    ? (Usuario) session.getAttribute("usuarioLogado")
                    : null;

            Long usuarioId = (usuarioObj != null) ? Long.valueOf(usuarioObj.getId()) : null;
            String usuarioNome = (usuarioObj != null && usuarioObj.getUsername() != null && !usuarioObj.getUsername().isBlank())
                    ? usuarioObj.getUsername()
                    : obterUsuarioSessao(req);

            String antJson = (dadosAnterioresJson != null && !dadosAnterioresJson.isBlank()) ? dadosAnterioresJson : "{}";
            String novJson = (dadosNovosJson != null && !dadosNovosJson.isBlank()) ? dadosNovosJson : "{}";

            AuditoriaService.registrar(
                    usuarioId,
                    usuarioNome,
                    "Recebimento",
                    acao,
                    entidade,
                    registroId > 0 ? registroId : null,
                    descricao,
                    antJson,
                    novJson,
                    obterIpCliente(req)
            );
        } catch (Exception e) {
            System.err.println("Erro ao registrar auditoria de recebimento: " + e.getMessage());
        }
    }

    private OpcaoRecebimentoDTO resolverTipo(List<OpcaoRecebimentoDTO> tipos, int idTipo, String codigo) {
        for (OpcaoRecebimentoDTO t : tipos) {
            if (idTipo > 0 && t.getId() == idTipo) {
                return t;
            }
            if (codigo != null && codigo.equalsIgnoreCase(t.getCodigo())) {
                return t;
            }
        }
        return null;
    }

    private Planejamento resolverPlanejamento(List<Planejamento> planejamentos, int idPlanejamento) {
        if (idPlanejamento <= 0) {
            return null;
        }
        for (Planejamento p : planejamentos) {
            if (p.getId() != null && p.getId() == idPlanejamento) {
                return p;
            }
        }
        return null;
    }

    private OpcaoRecebimentoDTO resolverStatus(List<OpcaoRecebimentoDTO> statusList, int idStatus, String codigo) {
        for (OpcaoRecebimentoDTO s : statusList) {
            if (idStatus > 0 && s.getId() == idStatus) {
                return s;
            }
            if (codigo != null && codigo.equalsIgnoreCase(s.getCodigo())) {
                return s;
            }
        }
        return null;
    }

    private String obterUsuarioSessao(HttpServletRequest req) {
        HttpSession session = req.getSession(false);
        if (session == null) return null;

        Object userObj = session.getAttribute("usuarioLogado");
        if (userObj == null) {
            userObj = session.getAttribute("usuario");
        }
        if (userObj == null) return null;

        if (userObj instanceof String) {
            return RecebimentoUtil.trimToNull((String) userObj);
        }

        for (String metodo : List.of("getUsername", "getLogin", "getUsuario", "getNome")) {
            try {
                Method m = userObj.getClass().getMethod(metodo);
                Object val = m.invoke(userObj);
                if (val != null && RecebimentoUtil.trimToNull(val.toString()) != null) {
                    return val.toString().trim();
                }
            } catch (Exception ignored) {
            }
        }

        return RecebimentoUtil.trimToNull(userObj.toString());
    }
}
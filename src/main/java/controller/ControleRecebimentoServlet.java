package controller;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonPrimitive;
import com.google.gson.JsonSerializer;

import dao.ControleRecebimentoDAO;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.MultipartConfig;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.Part;
import model.RecebimentoMovimentacao;
import util.RecebimentoUtil;

import java.io.IOException;
import java.io.InputStream;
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

    private static final String UPLOAD_DIR = System.getProperty(
            "nexacore.upload.dir",
            System.getProperty("user.home") + "/nexacore-uploads/recebimento"
    );

    private ControleRecebimentoDAO dao;
    private final Gson gson = new GsonBuilder()
            .registerTypeAdapter(LocalDate.class, (JsonSerializer<LocalDate>) (src, typeOfSrc, context) ->
                    src == null ? null : new JsonPrimitive(src.toString()))
            .create();

    @Override
    public void init() throws ServletException {
        this.dao = new ControleRecebimentoDAO();
    }

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        boolean isApi = req.getRequestURI().contains("/api/")
                || "1".equals(req.getParameter("json"))
                || "XMLHttpRequest".equals(req.getHeader("X-Requested-With"));

        if (!isApi) {
            req.getRequestDispatcher("/WEB-INF/jsp/controle-recebimento.jsp").forward(req, resp);
            return;
        }

        resp.setContentType("application/json; charset=UTF-8");

        int idFilial = RecebimentoUtil.parseIntOrDefault(req.getParameter("idFilial"), 6);
        String tipo = req.getParameter("tipo");
        String status = req.getParameter("status");
        String busca = req.getParameter("busca");

        try {
            List<RecebimentoMovimentacao> linhas = dao.listar(idFilial, tipo, status, busca);
            resp.getWriter().write(gson.toJson(linhas));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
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

        handleCriarMovimentacao(req, resp);
    }

    private void handleCriarMovimentacao(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String tipo = RecebimentoUtil.trimToNull(req.getParameter("tipoMovimentacao"));
        if (tipo == null) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write(gson.toJson(Map.of("erro", "Tipo de movimentação é obrigatório.")));
            return;
        }

        RecebimentoMovimentacao item = new RecebimentoMovimentacao();
        item.setIdFilial(RecebimentoUtil.parseIntOrDefault(req.getParameter("idFilial"), 6));
        item.setOrigemCodigo(RecebimentoUtil.parseIntOrDefault(req.getParameter("origemCodigo"), 151));
        item.setTipoMovimentacao(tipo);
        item.setDirecao(RecebimentoUtil.resolverDirecao(req.getParameter("direcao"), tipo));
        item.setParceiroNome(RecebimentoUtil.trimToNull(req.getParameter("parceiroNome")));
        item.setNumeroNota(RecebimentoUtil.trimToNull(req.getParameter("numeroNota")));
        item.setPedidoCross(RecebimentoUtil.trimToNull(req.getParameter("pedidoCross")));
        item.setDataEmissao(RecebimentoUtil.parseLocalDateOrNull(req.getParameter("dataEmissao")));
        item.setDataRecebida(RecebimentoUtil.parseLocalDateOrNull(req.getParameter("dataRecebida")));
        item.setDataLancamento(RecebimentoUtil.parseLocalDateOrNull(req.getParameter("dataLancamento")));
        item.setQtdItens(RecebimentoUtil.parseBigDecimalOrZero(req.getParameter("qtdItens")));
        item.setValorTotal(RecebimentoUtil.parseBigDecimalOrZero(req.getParameter("valorTotal")));
        item.setResponsavel(RecebimentoUtil.trimToNull(req.getParameter("responsavel")));

        String motivo = RecebimentoUtil.trimToNull(req.getParameter("motivoPendencia"));
        String status = RecebimentoUtil.trimToNull(req.getParameter("statusEntrada"));
        if (status == null) {
            status = (motivo != null) ? "PENDENTE" : "OK";
        }
        item.setStatusEntrada(status);
        item.setMotivoPendencia(motivo);
        item.setObservacao(RecebimentoUtil.trimToNull(req.getParameter("observacao")));

        try {
            long novoId = dao.inserir(item);
            resp.getWriter().write(gson.toJson(Map.of("ok", true, "id", novoId)));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }

    private void handleBaixaPendencia(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        long idNota = RecebimentoUtil.parseLongOrZero(req.getParameter("idNota"));
        String obs = req.getParameter("observacao");

        try {
            boolean ok = dao.darBaixaPendencia(idNota, obs);
            resp.getWriter().write(gson.toJson(Map.of("ok", ok)));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }

    private void handleUploadFoto(HttpServletRequest req, HttpServletResponse resp) throws IOException, ServletException {
        long idNota = RecebimentoUtil.parseLongOrZero(req.getParameter("idNota"));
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

        String nomeOriginal = Paths.get(arquivo.getSubmittedFileName()).getFileName().toString();
        String nomeSalvo = RecebimentoUtil.gerarNomeArquivoSeguro(nomeOriginal);

        Path pastaDestino = Paths.get(UPLOAD_DIR, String.valueOf(idNota));
        Files.createDirectories(pastaDestino);
        Path destinoFinal = pastaDestino.resolve(nomeSalvo);

        try (InputStream in = arquivo.getInputStream()) {
            Files.copy(in, destinoFinal, StandardCopyOption.REPLACE_EXISTING);
        }

        try {
            dao.registrarAnexo(
                    idNota,
                    categoria,
                    nomeOriginal,
                    destinoFinal.toString(),
                    arquivo.getContentType(),
                    arquivo.getSize(),
                    req.getParameter("enviadoPor")
            );
            resp.getWriter().write(gson.toJson(Map.of("ok", true, "arquivo", nomeOriginal)));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }
}
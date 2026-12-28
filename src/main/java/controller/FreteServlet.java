package controller;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import dao.ConsultaFreteDAO;
import dao.FreteDAO;
import dao.FreteExportacaoDAO;
import dao.TransportadoraDAO;
import dto.FreteConsultaFiltro;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import model.Frete;
import model.Transportadora;
import model.Usuario;
import model.enums.PerfilUsuario;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.util.AreaReference;
import org.apache.poi.ss.util.CellReference;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFTable;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.openxmlformats.schemas.spreadsheetml.x2006.main.CTTableStyleInfo;
import com.itextpdf.io.font.constants.StandardFonts;
import com.itextpdf.kernel.colors.DeviceRgb;
import com.itextpdf.kernel.font.PdfFont;
import com.itextpdf.kernel.font.PdfFontFactory;
import com.itextpdf.kernel.geom.PageSize;
import com.itextpdf.kernel.pdf.PdfDocument;
import com.itextpdf.kernel.pdf.PdfWriter;
import com.itextpdf.layout.Document;
import com.itextpdf.layout.element.Cell;
import com.itextpdf.layout.element.Paragraph;
import com.itextpdf.layout.element.Table;
import com.itextpdf.layout.properties.TextAlignment;
import com.itextpdf.layout.properties.UnitValue;
import com.itextpdf.layout.properties.VerticalAlignment;
import util.AuditoriaService;
import util.LocalDateAdapter;
import util.LocalTimeAdapter;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.OutputStream;
import java.io.PrintWriter;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

//Front Controller do módulo de Fretes: roteia telas (JSP), operações CRUD/JSON e delega
//o streaming de exportação (Excel/PDF) ao FreteExportacaoDAO com controle de permissão e auditoria.
@WebServlet("/FreteServlet")
public class FreteServlet extends HttpServlet {
    private static final long serialVersionUID = 1L;

    // Identificação do módulo, telas JSP, paginação e filial padrão (Matriz)
    private static final String REQUIRED_MODULE = "frete";
    private static final String LANCAR_FRETE_PAGE = "/WEB-INF/jsp/lancar-frete.jsp";
    private static final String CONSULTA_FRETE_PAGE = "/WEB-INF/jsp/consulta-frete.jsp";
    private static final int REGISTROS_POR_PAGINA = 30;
    private static final int FILIAL_PADRAO = 7;
    private static final DeviceRgb HEADER_BG_COLOR = new DeviceRgb(220, 220, 220);

    // Camada de acesso a dados (DAOs) e serializador JSON com adaptadores de data/hora
    private final FreteDAO freteDAO = new FreteDAO();
    private final ConsultaFreteDAO consultaFreteDAO = new ConsultaFreteDAO();
    private final FreteExportacaoDAO freteExportacaoDAO = new FreteExportacaoDAO(consultaFreteDAO);
    private final TransportadoraDAO transportadoraDAO = new TransportadoraDAO();

    private Gson gson;

    // Inicializa o Gson com suporte a LocalDate e LocalTime
    @Override
    public void init() throws ServletException {
        super.init();
        this.gson = new GsonBuilder()
                .registerTypeAdapter(LocalDate.class, new LocalDateAdapter())
                .registerTypeAdapter(LocalTime.class, new LocalTimeAdapter())
                .setPrettyPrinting()
                .create();
    }

    // Descobre a ação solicitada (prioriza "acao", depois "action", depois atributo de request)
    private String resolverAcao(HttpServletRequest req, String padrao) {
        String acao = req.getParameter("acao");
        if (acao == null || acao.isBlank()) {
            acao = req.getParameter("action");
        }
        if (acao == null || acao.isBlank()) {
            Object attr = req.getAttribute("acao");
            if (attr != null) acao = attr.toString();
        }
        return (acao == null || acao.isBlank()) ? padrao : acao.trim().toLowerCase();
    }

    // Recupera o usuário autenticado da sessão sem criar sessão nova
    private Usuario obterUsuario(HttpServletRequest req) {
        HttpSession session = req.getSession(false);
        return (session != null) ? (Usuario) session.getAttribute("usuarioLogado") : null;
    }

    // Resolve a filial ativa do usuário; se não houver, cai na filial padrão (7)
    private int resolverFilial(Usuario usuario) {
        return (usuario != null && usuario.getUnidadeAtivaId() != null)
                ? usuario.getUnidadeAtivaId()
                : FILIAL_PADRAO;
    }

    // Verifica se o perfil possui privilégio administrativo global
    private boolean isAdmin(Usuario usuario) {
        if (usuario == null) return false;
        String perfil = usuario.getPerfil();
        return PerfilUsuario.SUPER_ADMINISTRADOR.name().equalsIgnoreCase(perfil)
                || PerfilUsuario.ADMINISTRADOR.name().equalsIgnoreCase(perfil)
                || (perfil != null && perfil.toLowerCase().contains("admin"));
    }

    // Valida acesso de leitura ao módulo (módulo liberado ou qualquer permissão granular)
    private boolean checkReadPermission(Usuario usuario) {
        if (usuario == null) return false;
        if (isAdmin(usuario)) return true;

        List<String> modulos = usuario.getModulosPermitidos();
        boolean moduloLiberado = modulos != null
                && modulos.stream().anyMatch(m -> m.equalsIgnoreCase(REQUIRED_MODULE));

        return moduloLiberado
                || usuario.temPermissao(REQUIRED_MODULE, "CONSULTAR")
                || usuario.temPermissao(REQUIRED_MODULE, "INSERIR")
                || usuario.temPermissao(REQUIRED_MODULE, "EDITAR")
                || usuario.temPermissao(REQUIRED_MODULE, "EXCLUIR");
    }

    // Valida permissão específica de escrita (INSERIR, EDITAR, EXCLUIR)
    private boolean checkWritePermission(Usuario usuario, String acaoDesejada) {
        if (usuario == null) return false;
        if (isAdmin(usuario)) return true;
        return usuario.temPermissao(REQUIRED_MODULE, acaoDesejada);
    }

    // Redireciona para o menu exibindo mensagem de acesso negado (fluxo de tela/HTML)
    private void negarAcessoRedirect(HttpServletRequest req, HttpServletResponse resp, String mensagem) throws IOException {
        HttpSession session = req.getSession(true);
        session.setAttribute("toastMessage", mensagem);
        String encoded = URLEncoder.encode(mensagem, StandardCharsets.UTF_8);
        resp.sendRedirect(req.getContextPath() + "/MenuServlet?errorMsg=" + encoded);
    }

    // Responde HTTP 403 em JSON para chamadas Fetch/AJAX
    private void negarAcessoJson(HttpServletResponse resp, String mensagem) throws IOException {
        resp.setStatus(HttpServletResponse.SC_FORBIDDEN);
        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");
        resp.getWriter().write(gson.toJson(Map.of("error", mensagem, "erro", mensagem, "success", false)));
        resp.getWriter().flush();
    }

    // Front Controller GET: abre telas JSP, autocomplete ou exportação
    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        String acao = resolverAcao(req, "tela-lancamento");
        switch (acao) {
            case "autocomplete", "transportadoras" -> autocompleteTransportadoras(req, resp);
            case "consulta", "tela-consulta" -> abrirTelaConsulta(req, resp);
            case "exportar" -> exportarFretes(req, resp);
            case "listar", "lancamento", "tela-lancamento" -> abrirTelaLancamento(req, resp);
            default -> resp.sendError(HttpServletResponse.SC_BAD_REQUEST, "Ação GET inválida: " + acao);
        }
    }

    // Front Controller POST: despacha exportação, consulta JSON, listagem/busca ou inserção
    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        String exportType = obterParametroOuAtributo(req, "exportType");
        String dataType = obterParametroOuAtributo(req, "dataType");
        String acao = resolverAcao(req, "inserir");

        if ("exportar".equals(acao) || (exportType != null && !exportType.isBlank() && "fretes".equals(dataType))) {
            exportarFretes(req, resp);
            return;
        }

        switch (acao) {
            case "consultar" -> consultarJson(req, resp);
            case "listar", "buscageral" -> listarJson(req, resp, acao);
            case "inserir", "lancar" -> inserirFrete(req, resp);
            default -> resp.sendError(HttpServletResponse.SC_BAD_REQUEST, "Ação POST inválida: " + acao);
        }
    }

    // Atualiza um frete existente, checa duplicidade de NF/transportadora e registra auditoria
    @Override
    protected void doPut(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        Usuario usuario = obterUsuario(req);
        if (!checkWritePermission(usuario, "EDITAR")) {
            negarAcessoJson(resp, "Acesso negado para editar frete.");
            return;
        }

        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");
        PrintWriter out = resp.getWriter();
        String ipCliente = obterIpCliente(req);

        try {
            Frete freteNovo = gson.fromJson(getJsonPayload(req), Frete.class);
            freteNovo.setIdFilial(resolverFilial(usuario));

            if (freteDAO.existeNfParaTransportadoraEdicao(freteNovo.getNotaFiscal(), freteNovo.getIdTransportadora(), freteNovo.getId())) {
                resp.setStatus(HttpServletResponse.SC_CONFLICT);
                out.print(gson.toJson(Map.of(
                        "success", false,
                        "message", "Atenção: Já existe outro lançamento com a Nota Fiscal " + freteNovo.getNotaFiscal() + " para esta transportadora!"
                )));
                return;
            }

            Frete freteAntigo = freteDAO.buscarPorIdComNomeTransportadora(freteNovo.getId());
            if (freteDAO.atualizar(freteNovo)) {
                Frete freteAtualizado = freteDAO.buscarPorIdComNomeTransportadora(freteNovo.getId());
                AuditoriaService.registrar(
                        Long.valueOf(usuario.getId()),
                        usuario.getUsername(),
                        "Fretes",
                        "EDITAR",
                        "fretes",
                        (long) freteNovo.getId(),
                        "Atualização de dados do frete - NF: " + freteNovo.getNotaFiscal(),
                        gson.toJson(freteAntigo),
                        gson.toJson(freteAtualizado),
                        ipCliente
                );
                resp.setStatus(HttpServletResponse.SC_OK);
                out.print(gson.toJson(Map.of("success", true, "message", "Frete atualizado com sucesso!", "frete", freteAtualizado)));
            }
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            out.print(gson.toJson(Map.of("success", false, "erro", e.getMessage())));
        } finally {
            out.flush();
        }
    }

    // Exclui um frete por ID e grava o snapshot anterior/posterior na auditoria
    @Override
    protected void doDelete(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        Usuario usuario = obterUsuario(req);
        if (!checkWritePermission(usuario, "EXCLUIR")) {
            negarAcessoJson(resp, "Acesso negado para excluir frete.");
            return;
        }

        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");
        String ipCliente = obterIpCliente(req);

        try {
            String idParam = req.getParameter("id");
            if (idParam == null || idParam.isBlank()) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                return;
            }

            int idFrete = Integer.parseInt(idParam);
            Frete freteExcluido = freteDAO.buscarPorIdComNomeTransportadora(idFrete);

            if (freteDAO.excluir(idFrete)) {
                String descricao = (freteExcluido != null)
                        ? "Exclusão de frete - NF: " + freteExcluido.getNotaFiscal() + " | Transp: " + freteExcluido.getNomeTransportadora()
                        : "Exclusão de frete ID: " + idFrete;

                AuditoriaService.registrar(
                        Long.valueOf(usuario.getId()),
                        usuario.getUsername(),
                        "Fretes",
                        "EXCLUIR",
                        "fretes",
                        (long) idFrete,
                        descricao,
                        freteExcluido != null ? gson.toJson(freteExcluido) : "{}",
                        "{\"status\": \"Excluído\"}",
                        ipCliente
                );

                resp.setStatus(HttpServletResponse.SC_OK);
                resp.getWriter().write(gson.toJson(Map.of("success", true, "message", "Frete excluído.")));
            }
        } catch (NumberFormatException e) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write(gson.toJson(Map.of("success", false, "erro", "ID inválido.")));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("success", false, "erro", e.getMessage())));
        } finally {
            resp.getWriter().flush();
        }
    }

    // Prepara atributos iniciais (transportadoras e fretes do dia) e encaminha para lancar-frete.jsp
    private void abrirTelaLancamento(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        Usuario usuario = obterUsuario(req);
        if (!checkReadPermission(usuario)) {
            negarAcessoRedirect(req, resp, "Acesso negado. Você não tem permissão para o módulo de Lançamento de Fretes.");
            return;
        }
        if (!checkWritePermission(usuario, "INSERIR") && !checkWritePermission(usuario, "EDITAR")) {
            negarAcessoRedirect(req, resp, "Acesso Negado: Seu perfil possui apenas permissão de Consulta para este módulo.");
            return;
        }

        int idUnidade = resolverFilial(usuario);
        try {
            req.setAttribute("transportadoras", transportadoraDAO.listar());
        } catch (Exception e) {
            System.err.println("Aviso ao listar transportadoras: " + e.getMessage());
        }

        try {
            LocalDate hoje = LocalDate.now();
            String orderBy = req.getParameter("orderBy") != null ? req.getParameter("orderBy") : "data";
            String orderDir = req.getParameter("orderDir") != null ? req.getParameter("orderDir") : "DESC";

            List<Frete> fretesIniciais = freteDAO.listarFretesDoDiaPaginado(hoje, REGISTROS_POR_PAGINA, 0, orderBy, orderDir, idUnidade);
            int total = freteDAO.contarTotalFretesDoDia(hoje, idUnidade);

            req.setAttribute("fretesIniciaisJsonInput", gson.toJson(fretesIniciais));
            req.setAttribute("totalRegistrosJSP", total);
        } catch (Exception e) {
            e.printStackTrace();
            req.setAttribute("fretesIniciaisJsonInput", "[]");
            req.setAttribute("totalRegistrosJSP", 0);
        }

        req.setAttribute("registrosPorPaginaJSP", REGISTROS_POR_PAGINA);
        req.setAttribute("paginaAtualJSP", 1);
        req.getRequestDispatcher(LANCAR_FRETE_PAGE).forward(req, resp);
    }

    // Carrega dados base do filtro e encaminha para consulta-frete.jsp
    private void abrirTelaConsulta(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        Usuario usuario = obterUsuario(req);
        if (!checkReadPermission(usuario)) {
            negarAcessoRedirect(req, resp, "Acesso negado. Você não tem permissão para o módulo de Consulta de Fretes.");
            return;
        }

        try {
            req.setAttribute("transportadoras", transportadoraDAO.listar());
        } catch (Exception e) {
            System.err.println("ERRO ao buscar transportadoras: " + e.getMessage());
        }

        req.setAttribute("listaFretes", new ArrayList<Frete>());
        req.setAttribute("filtroAtual", new FreteConsultaFiltro());
        req.getRequestDispatcher(CONSULTA_FRETE_PAGE).forward(req, resp);
    }

    // Retorna lista JSON de transportadoras ativas para o cache do autocomplete e modal F1
    private void autocompleteTransportadoras(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        Usuario usuario = obterUsuario(req);
        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");

        if (!checkReadPermission(usuario)) {
            resp.setStatus(HttpServletResponse.SC_FORBIDDEN);
            resp.getWriter().write("[]");
            return;
        }

        String termo = req.getParameter("termo") != null ? req.getParameter("termo").trim() : "";
        int limite = parseIntOrDefault(req.getParameter("limite"), 1000);
        int offset = parseIntOrDefault(req.getParameter("offset"), 0);

        try {
            List<Transportadora> lista = transportadoraDAO.listarItens("ATIVA", offset, limite, termo, "razao_social", "ASC");
            resp.getWriter().print(gson.toJson(lista));
        } catch (SQLException e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().print("[]");
        }
    }

    // Retorna fretes paginados em JSON (fretes do dia ou busca geral) filtrados pela filial ativa
    private void listarJson(HttpServletRequest req, HttpServletResponse resp, String acao) throws IOException {
        Usuario usuario = obterUsuario(req);
        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");
        PrintWriter out = resp.getWriter();

        if (usuario == null) {
            resp.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            return;
        }
        if (!checkReadPermission(usuario)) {
            negarAcessoJson(resp, "Acesso negado para listar fretes.");
            return;
        }

        try {
            int idUnidade = resolverFilial(usuario);
            String termo = req.getParameter("termo") != null ? req.getParameter("termo").trim() : "";
            int pagina = Math.max(1, parseIntOrDefault(req.getParameter("pagina"), 1));
            int limite = Math.max(1, parseIntOrDefault(req.getParameter("registrosPorPagina"), REGISTROS_POR_PAGINA));
            String orderBy = req.getParameter("orderBy");
            String orderDir = req.getParameter("orderDir");
            int offset = (pagina - 1) * limite;

            List<Frete> lista;
            int total;
            LocalDate hoje = LocalDate.now();

            if (("buscageral".equals(acao) || "buscaGeral".equalsIgnoreCase(req.getParameter("action"))) && !termo.isEmpty()) {
                lista = freteDAO.listarPorTermoPaginado(termo, limite, offset, orderBy, orderDir, idUnidade);
                total = freteDAO.contarTotalFretesPorTermo(termo, idUnidade);
            } else {
                lista = freteDAO.listarFretesDoDiaPaginado(hoje, limite, offset, orderBy, orderDir, idUnidade);
                total = freteDAO.contarTotalFretesDoDia(hoje, idUnidade);
            }

            Map<String, Object> responseData = new HashMap<>();
            responseData.put("fretes", lista);
            responseData.put("totalRegistros", total);
            out.print(gson.toJson(responseData));
            out.flush();
        } catch (Exception e) {
            e.printStackTrace();
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            out.print(gson.toJson(Map.of("success", false, "message", e.getMessage())));
        } finally {
            out.flush();
        }
    }

    // Consulta fretes filtrados com paginação e totais agregados (volume, peso, NF, frete) em JSON
    private void consultarJson(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        Usuario usuario = obterUsuario(req);
        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");
        PrintWriter out = resp.getWriter();

        if (!checkReadPermission(usuario)) {
            negarAcessoJson(resp, "Acesso negado para consultar fretes.");
            return;
        }

        try {
            int paginaAtual = Math.max(1, parseIntOrDefault(req.getParameter("pagina"), 1));
            int limite = Math.max(1, parseIntOrDefault(req.getParameter("limite"), 50));
            int offset = (paginaAtual - 1) * limite;

            FreteConsultaFiltro filtro = construirFiltro(req, usuario);
            String sortColumn = req.getParameter("colunaOrdenacao");
            String sortDirection = req.getParameter("direcaoOrdenacao");
            filtro.setSortColumn((sortColumn == null || sortColumn.isBlank()) ? "dataLancamento" : sortColumn);
            filtro.setSortDirection((sortDirection == null || sortDirection.isBlank()) ? "desc" : sortDirection);

            Map<String, Object> resultado = consultaFreteDAO.consultarComPaginacaoEAgregados(filtro, offset, limite);
            int totalRegistros = (int) resultado.getOrDefault("totalRegistros", 0);
            int totalPaginas = (totalRegistros == 0) ? 0 : (int) Math.ceil((double) totalRegistros / limite);

            Map<String, Object> responseData = new HashMap<>();
            responseData.put("fretes", resultado.get("fretes"));
            responseData.put("totalPaginas", totalPaginas);
            responseData.put("paginaAtual", paginaAtual);
            responseData.put("limite", limite);
            responseData.put("totalVolume", resultado.getOrDefault("totalVolume", 0.0));
            responseData.put("totalPesoLiquido", resultado.getOrDefault("totalPesoLiquido", 0.0));
            responseData.put("totalValorNf", resultado.getOrDefault("totalValorNf", 0.0));
            responseData.put("totalValorFrete", resultado.getOrDefault("totalValorFrete", 0.0));

            out.print(gson.toJson(responseData));
            out.flush();
        } catch (NumberFormatException e) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            out.print(gson.toJson(Map.of("error", "Erro no formato dos dados de filtro.")));
        } catch (SQLException e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            out.print(gson.toJson(Map.of("error", "Erro ao acessar o banco de dados: " + e.getMessage())));
        } finally {
            out.flush();
        }
    }

 // Insere um novo frete via JSON, bloqueia NF duplicada para a mesma transportadora e audita
    private void inserirFrete(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        Usuario usuario = obterUsuario(req);
        if (!checkWritePermission(usuario, "INSERIR")) {
            negarAcessoJson(resp, "Acesso negado para inserir frete.");
            return;
        }

        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");
        PrintWriter out = resp.getWriter();
        String ipCliente = obterIpCliente(req);

        try {
            Frete frete = gson.fromJson(getJsonPayload(req), Frete.class);
            frete.setIdFilial(resolverFilial(usuario));

            // Evita lançamento duplicado da mesma NF para a mesma transportadora
            if (freteDAO.existeNfParaTransportadora(frete.getNotaFiscal(), frete.getIdTransportadora())) {
                resp.setStatus(HttpServletResponse.SC_CONFLICT);
                out.print(gson.toJson(Map.of(
                        "success", false,
                        "message", "Atenção: A Nota Fiscal " + frete.getNotaFiscal() + " já foi lançada para esta transportadora!"
                )));
                return;
            }

            Frete freteSalvo = freteDAO.salvarERetornar(frete);
            if (freteSalvo != null) {
                AuditoriaService.registrar(
                        Long.valueOf(usuario.getId()),
                        usuario.getUsername(),
                        "Fretes",
                        "CRIAR",
                        "fretes",
                        (long) freteSalvo.getId(),
                        "Lançamento de novo frete - NF: " + freteSalvo.getNotaFiscal(),
                        "{}",
                        gson.toJson(freteSalvo),
                        ipCliente
                );
                resp.setStatus(HttpServletResponse.SC_CREATED);
                out.print(gson.toJson(Map.of("success", true, "message", "Frete inserido com sucesso!", "frete", freteSalvo)));
            }
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            out.print(gson.toJson(Map.of("success", false, "erro", e.getMessage())));
        } finally {
            out.flush();
        }
    }

    // Delega o streaming JDBC para o FreteExportacaoDAO e despacha Excel (.xlsx) ou PDF
    private void exportarFretes(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        Usuario usuario = obterUsuario(req);
        if (usuario == null) {
            if (!resp.isCommitted()) resp.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Sessão expirada.");
            return;
        }
        if (!checkReadPermission(usuario)) {
            negarAcessoJson(resp, "Acesso negado para exportar fretes.");
            return;
        }

        String format = obterParametroOuAtributo(req, "format");
        if (format == null || format.isBlank()) {
            format = obterParametroOuAtributo(req, "exportType");
        }
        if (format == null || format.isBlank()) {
            if (!resp.isCommitted()) resp.sendError(HttpServletResponse.SC_BAD_REQUEST, "Formato não especificado.");
            return;
        }

        FreteConsultaFiltro filtro = construirFiltro(req, usuario);
        List<String> headers = List.of(
                "ID", "Unidade", "Data Cadastro", "Hora", "Nota Fiscal", "Transportadora",
                "Origem", "Destino", "Volume", "Peso Líquido", "Valor NF", "%", "Valor Frete", "Observação"
        );

        try {
            if ("excel".equalsIgnoreCase(format)) {
                gerarExcel(resp, filtro, headers);
            } else if ("pdf".equalsIgnoreCase(format)) {
                gerarPdf(resp, filtro, headers);
            } else if (!resp.isCommitted()) {
                resp.sendError(HttpServletResponse.SC_BAD_REQUEST, "Formato inválido.");
            }
        } catch (Exception e) {
            e.printStackTrace();
            if (!resp.isCommitted()) {
                resp.sendError(HttpServletResponse.SC_INTERNAL_SERVER_ERROR, "Erro ao gerar relatório de fretes.");
            }
        }
    }

    // Extrai parâmetros/atributos de filtro (período, transportadora, termo) e amarra à filial do usuário
    private FreteConsultaFiltro construirFiltro(HttpServletRequest req, Usuario usuario) {
        FreteConsultaFiltro filtro = new FreteConsultaFiltro();
        if (usuario != null && usuario.getUnidadeAtivaId() != null) {
            filtro.setIdFilial(usuario.getUnidadeAtivaId());
        }

        String dataInicio = obterParametroOuAtributo(req, "dataInicio");
        String dataFim = obterParametroOuAtributo(req, "dataFim");
        String idTransportadoraStr = obterParametroOuAtributo(req, "transportadoraId");
        String termoPesquisa = obterParametroOuAtributo(req, "termoPesquisa");
        String campoPesquisa = obterParametroOuAtributo(req, "campoPesquisa");

        if (dataInicio != null && !dataInicio.isBlank()) filtro.setDataInicio(dataInicio);
        if (dataFim != null && !dataFim.isBlank()) filtro.setDataFim(dataFim);
        if (idTransportadoraStr != null && !idTransportadoraStr.isBlank() && !"0".equals(idTransportadoraStr)) {
            filtro.setIdTransportadora(Integer.parseInt(idTransportadoraStr));
        }
        if (termoPesquisa != null && !termoPesquisa.isBlank()) {
            filtro.setTermoPesquisa(termoPesquisa);
            filtro.setCampoPesquisa(campoPesquisa);
        }
        return filtro;
    }

    // Helpers de leitura de request e parsing seguro
    private String obterParametroOuAtributo(HttpServletRequest req, String nome) {
        String param = req.getParameter(nome);
        if (param != null) return param;
        Object attr = req.getAttribute(nome);
        return attr != null ? attr.toString() : null;
    }

    private int parseIntOrDefault(String valor, int padrao) {
        if (valor == null || valor.isBlank()) return padrao;
        try {
            return Integer.parseInt(valor.trim());
        } catch (NumberFormatException e) {
            return padrao;
        }
    }

    private String obterIpCliente(HttpServletRequest request) {
        String ip = request.getHeader("X-Forwarded-For");
        return (ip == null || ip.isBlank()) ? request.getRemoteAddr() : ip;
    }

    private String getJsonPayload(HttpServletRequest request) throws IOException {
        StringBuilder sb = new StringBuilder();
        try (BufferedReader reader = request.getReader()) {
            String line;
            while ((line = reader.readLine()) != null) sb.append(line);
        }
        return sb.toString();
    }

    // Gera planilha .xlsx com Apache POI consumindo linhas via FreteExportacaoDAO
    private void gerarExcel(HttpServletResponse response, FreteConsultaFiltro filtro, List<String> headers) throws Exception {
        try (XSSFWorkbook workbook = new XSSFWorkbook()) {
            XSSFSheet sheet = workbook.createSheet("Fretes");
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.size(); i++) {
                headerRow.createCell(i).setCellValue(headers.get(i));
            }

            final int[] rowIndex = {1};
            freteExportacaoDAO.exportarStreaming(filtro, linha -> {
                Row row = sheet.createRow(rowIndex[0]++);
                Object[] valores = valoresDaLinha(linha);
                for (int j = 0; j < valores.length; j++) {
                    Object val = valores[j];
                    row.createCell(j).setCellValue(val != null ? val.toString() : "");
                }
            });

            if (rowIndex[0] > 1) {
                AreaReference reference = workbook.getCreationHelper().createAreaReference(
                        new CellReference(0, 0),
                        new CellReference(rowIndex[0] - 1, headers.size() - 1)
                );
                XSSFTable table = sheet.createTable(reference);
                table.setName("RelatorioFretes");
                table.setDisplayName("Relatorio_Fretes");
                table.getCTTable().addNewAutoFilter();
                CTTableStyleInfo style = table.getCTTable().addNewTableStyleInfo();
                style.setName("TableStyleMedium9");
                style.setShowRowStripes(true);
            }

            for (int i = 0; i < headers.size(); i++) {
                sheet.autoSizeColumn(i);
            }

            response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            response.setHeader("Content-Disposition", "attachment; filename=\"fretes_exportados.xlsx\"");
            try (OutputStream out = response.getOutputStream()) {
                workbook.write(out);
            }
        }
    }

    // Gera PDF paisagem (A4 rotate) com iText 7 em blocos de 1000 linhas via FreteExportacaoDAO
    private void gerarPdf(HttpServletResponse response, FreteConsultaFiltro filtro, List<String> headers) throws Exception {
        response.setContentType("application/pdf");
        response.setHeader("Content-Disposition", "attachment; filename=\"fretes_exportados.pdf\"");

        try (OutputStream out = response.getOutputStream()) {
            PdfWriter writer = new PdfWriter(out);
            try { writer.setSmartMode(true); } catch (Throwable ignored) {}

            PdfDocument pdf = new PdfDocument(writer);
            pdf.setDefaultPageSize(PageSize.A4.rotate());
            Document document = new Document(pdf);
            document.setMargins(20, 20, 20, 20);

            PdfFont defaultFont = PdfFontFactory.createFont(StandardFonts.HELVETICA);
            PdfFont boldFont = PdfFontFactory.createFont(StandardFonts.HELVETICA_BOLD);

            document.add(new Paragraph("Relatório de Fretes")
                    .setFont(boldFont)
                    .setFontSize(18)
                    .setTextAlignment(TextAlignment.CENTER)
                    .setMarginBottom(20));

            float[] columnWidths = new float[headers.size()];
            for (int i = 0; i < headers.size(); i++) {
                String h = headers.get(i);
                if ("%".equals(h)) columnWidths[i] = 0.8f;
                else if ("Transportadora".equals(h) || "Origem".equals(h) || "Destino".equals(h)) columnWidths[i] = 2.2f;
                else if ("Observação".equals(h)) columnWidths[i] = 2.0f;
                else columnWidths[i] = 1.3f;
            }

            final int CHUNK_SIZE = 1000;
            final int[] processedRows = {0};
            final Table[] tableRef = {criarTabelaPdf(headers, columnWidths, boldFont)};

            freteExportacaoDAO.exportarStreaming(filtro, linha -> {
                Object[] valores = valoresDaLinha(linha);
                for (int col = 0; col < valores.length; col++) {
                    Object val = valores[col];
                    String text = val != null ? val.toString() : "";
                    float fontSize = "Observação".equals(headers.get(col)) ? 7f : 8f;
                    tableRef[0].addCell(new Cell()
                            .add(new Paragraph(text).setFont(defaultFont).setFontSize(fontSize))
                            .setTextAlignment(TextAlignment.LEFT)
                            .setVerticalAlignment(VerticalAlignment.MIDDLE)
                            .setPadding(2f));
                }
                processedRows[0]++;
                if (processedRows[0] % CHUNK_SIZE == 0) {
                    document.add(tableRef[0]);
                    tableRef[0] = criarTabelaPdf(headers, columnWidths, boldFont);
                }
            });

            if (tableRef[0].getNumberOfRows() > 0) {
                document.add(tableRef[0]);
            }
            document.close();
        }
    }

    // Cria tabela PDF com cabeçalho repetível/estilizado
    private Table criarTabelaPdf(List<String> headers, float[] columnWidths, PdfFont boldFont) {
        Table table = new Table(UnitValue.createPercentArray(columnWidths));
        table.setWidth(UnitValue.createPercentValue(100));
        for (String header : headers) {
            table.addHeaderCell(new Cell()
                    .add(new Paragraph(header).setFont(boldFont).setFontSize(10f).setTextAlignment(TextAlignment.CENTER))
                    .setBackgroundColor(HEADER_BG_COLOR)
                    .setVerticalAlignment(VerticalAlignment.MIDDLE)
                    .setPadding(4f));
        }
        return table;
    }

    // Ordena os campos do record na mesma ordem dos cabeçalhos de exportação
    private Object[] valoresDaLinha(FreteExportacaoDAO.LinhaExportacao linha) {
        return new Object[] {
                linha.id(),
                linha.unidade(),
                linha.dataCadastro(),
                linha.hora(),
                linha.notaFiscal(),
                linha.transportadora(),
                linha.origem(),
                linha.destino(),
                linha.volume(),
                linha.pesoLiquido(),
                linha.valorNf(),
                linha.porcentagemFrete(),
                linha.valorFrete(),
                linha.observacao()
        };
    }
}
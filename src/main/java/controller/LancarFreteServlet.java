package controller;

import com.google.gson.Gson; 
import com.google.gson.GsonBuilder; 
import util.AuditoriaService;
import util.LocalDateAdapter; 
import util.LocalTimeAdapter; 
import java.time.LocalDate; 
import java.time.LocalTime; 
import dao.FreteDAO;
import dao.TransportadoraDAO;
import model.Frete;
import model.Transportadora;
import model.Usuario; 
import model.enums.PerfilUsuario;

import java.io.BufferedReader; 
import java.io.IOException;
import java.io.PrintWriter; 
import java.sql.SQLException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession; 

@WebServlet({"/LancarFreteServlet", "/ListarTransportadorasServlet"})
public class LancarFreteServlet extends HttpServlet {
    
    private final TransportadoraDAO transportadoraDAO = new TransportadoraDAO();
    private final FreteDAO freteDAO = new FreteDAO();
    private static final String CADASTRE_PAGE = "/WEB-INF/jsp/lancar-frete.jsp"; 
    private static final String REQUIRED_MODULE = "frete"; 
    private static final int REGISTROS_POR_PAGINA = 30;

    private final Gson gson = new GsonBuilder()
            .registerTypeAdapter(LocalDate.class, new LocalDateAdapter())
            .registerTypeAdapter(LocalTime.class, new LocalTimeAdapter())
            .create();

    private String obterIpCliente(HttpServletRequest request) {
        String ipCliente = request.getHeader("X-Forwarded-For");
        if (ipCliente == null || ipCliente.isEmpty()) {
            ipCliente = request.getRemoteAddr();
        }
        return ipCliente;
    }

    // Validação branda para leitura/consulta (GET)
    private boolean checkReadPermission(Usuario usuario) {
        if (usuario == null) return false;
        String perfil = usuario.getPerfil();
        
        if (PerfilUsuario.SUPER_ADMINISTRADOR.name().equalsIgnoreCase(perfil) ||
            PerfilUsuario.ADMINISTRADOR.name().equalsIgnoreCase(perfil) ||
            (perfil != null && perfil.toLowerCase().contains("admin"))) {
            return true;
        } 
        
        return usuario.temPermissao(REQUIRED_MODULE, "CONSULTAR") ||
               usuario.temPermissao(REQUIRED_MODULE, "INSERIR") ||
               usuario.temPermissao(REQUIRED_MODULE, "EDITAR") ||
               usuario.temPermissao(REQUIRED_MODULE, "EXCLUIR");
    }

    // Validação estrita para escrita (POST, PUT, DELETE) baseada na ação granular desejada
    private boolean checkWritePermission(Usuario usuario, String acaoDesejada) {
        if (usuario == null) return false;
        String perfil = usuario.getPerfil();
        
        if (PerfilUsuario.SUPER_ADMINISTRADOR.name().equalsIgnoreCase(perfil) ||
            PerfilUsuario.ADMINISTRADOR.name().equalsIgnoreCase(perfil) ||
            (perfil != null && perfil.toLowerCase().contains("admin"))) {
            return true;
        } 
        
        return usuario.temPermissao(REQUIRED_MODULE, acaoDesejada);
    }
    
    private void handleAccessDeniedGet(HttpServletRequest request, HttpServletResponse response) throws IOException {
        String errorMessage = "Acesso negado. Você não tem permissão para o módulo de Lançamento de Fretes.";
        HttpSession session = request.getSession(false);
        if (session != null) {
             session.setAttribute("toastMessage", errorMessage);
        }
        response.sendRedirect(request.getContextPath() + "/MenuServlet");
    }
    
    private void handleAccessDeniedAjax(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType("application/json"); 
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(gson.toJson(Map.of("error", "Acesso negado. Você não possui permissão para realizar esta operação.")));
        response.getWriter().flush();
    }
    
    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response) 
            throws ServletException, IOException {
        
        String path = request.getServletPath();
        HttpSession session = request.getSession(false);
        Usuario usuarioLogado = (session != null) ? (Usuario) session.getAttribute("usuarioLogado") : null;

        if ("/ListarTransportadorasServlet".equals(path)) {
            if (!checkReadPermission(usuarioLogado)) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                response.setContentType("application/json");
                response.getWriter().write("[]");
                return;
            }
            processarAutocomplete(request, response);
            return;
        }
        
        // Verifica se tem permissão de leitura genérica
        if (!checkReadPermission(usuarioLogado)) {
            handleAccessDeniedGet(request, response);
            return;
        }

     // --- BLOQUEIO DE SEGURANÇA: Se o usuário possui apenas permissão de Consulta ---
        if (!checkWritePermission(usuarioLogado, "INSERIR") && !checkWritePermission(usuarioLogado, "EDITAR")) {
            String mensagemErro = "Acesso Negado: Seu perfil possui apenas permissão de Consulta para este módulo. Entre em contato com o administrador.";
            HttpSession sess = request.getSession(true);
            sess.setAttribute("toastMessage", mensagemErro);
            
            // Codifica a mensagem para transitar com segurança na URL
            String mensagemEncoded = java.net.URLEncoder.encode(mensagemErro, "UTF-8");
            response.sendRedirect(request.getContextPath() + "/MenuServlet?errorMsg=" + mensagemEncoded);
            return;
        }
        // -------------------------------------------------------------------------------

        int idUnidadeAtiva = (usuarioLogado.getUnidadeAtivaId() != null) ? usuarioLogado.getUnidadeAtivaId() : 7;

        try {
            List<Transportadora> transportadoras = transportadoraDAO.listar();
            request.setAttribute("transportadoras", transportadoras);
        } catch (Exception e) {
            System.err.println("Aviso ao listar transportadoras: " + e.getMessage());
        }

        try {
            LocalDate hoje = LocalDate.now();
            String orderBy = request.getParameter("orderBy") != null ? request.getParameter("orderBy") : "data";
            String orderDir = request.getParameter("orderDir") != null ? request.getParameter("orderDir") : "DESC";
            
            List<Frete> fretesIniciais = freteDAO.listarFretesDoDiaPaginado(hoje, REGISTROS_POR_PAGINA, 0, orderBy, orderDir, idUnidadeAtiva); 
            int totalFretesIniciais = freteDAO.contarTotalFretesDoDia(hoje, idUnidadeAtiva);
            
            request.setAttribute("fretesIniciaisJsonInput", gson.toJson(fretesIniciais));
            request.setAttribute("totalRegistrosJSP", totalFretesIniciais);
        } catch (Exception e) {
            System.err.println("ERRO AO CARREGAR TELA INICIAL DE FRETES:");
            e.printStackTrace();
            request.setAttribute("fretesIniciaisJsonInput", "[]");
            request.setAttribute("totalRegistrosJSP", 0);
        }

        request.setAttribute("registrosPorPaginaJSP", REGISTROS_POR_PAGINA);
        request.setAttribute("paginaAtualJSP", 1); 

        request.getRequestDispatcher(CADASTRE_PAGE).forward(request, response);
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response) 
            throws ServletException, IOException {
        
        HttpSession session = request.getSession(false);
        Usuario usuarioLogado = (session != null) ? (Usuario) session.getAttribute("usuarioLogado") : null;
        
        String action = request.getParameter("action");
        
        // Se for requisição de listagem/busca (Ajax de consulta), exige apenas permissão de leitura
        if (action != null && !action.isEmpty()) {
            if (!checkReadPermission(usuarioLogado)) {
                handleAccessDeniedAjax(response);
                return;
            }
            processarListagemAjax(request, response);
            return;
        }

        // Se for inserção de novo frete, exige estritamente permissão de INSERIR
        if (!checkWritePermission(usuarioLogado, "INSERIR")) {
            handleAccessDeniedAjax(response);
            return;
        }

        response.setContentType("application/json"); 
        response.setCharacterEncoding("UTF-8");
        PrintWriter out = response.getWriter();
        String ipCliente = obterIpCliente(request);
        
        try {
            String jsonFrete = getJsonPayload(request);
            Frete frete = gson.fromJson(jsonFrete, Frete.class);
            
            frete.setIdFilial(usuarioLogado.getUnidadeAtivaId() != null ? usuarioLogado.getUnidadeAtivaId() : 7);

            if (freteDAO.existeNfParaTransportadora(frete.getNotaFiscal(), frete.getIdTransportadora())) {
                response.setStatus(HttpServletResponse.SC_CONFLICT); 
                out.print(gson.toJson(Map.of(
                    "success", false, 
                    "message", "Atenção: A Nota Fiscal " + frete.getNotaFiscal() + " já foi lançada para esta transportadora!"
                )));
                return; 
            }
            
            Frete freteSalvo = freteDAO.salvarERetornar(frete); 

            if (freteSalvo != null) {
                if (usuarioLogado != null) {
                    AuditoriaService.registrar(
                        Long.valueOf(usuarioLogado.getId()),
                        usuarioLogado.getUsername(),
                        "Fretes",
                        "CRIAR",
                        "fretes",
                        (long) freteSalvo.getId(),
                        "Lançamento de novo frete - NF: " + freteSalvo.getNotaFiscal(),
                        "{}",
                        gson.toJson(freteSalvo),
                        ipCliente
                    );
                }

                response.setStatus(HttpServletResponse.SC_CREATED);
                out.print(gson.toJson(Map.of("success", true, "message", "Frete inserido com sucesso!", "frete", freteSalvo)));
            }
        } catch (Exception e) {
            response.setStatus(500);
            out.print(gson.toJson(Map.of("success", false, "erro", e.getMessage())));
        } finally {
            out.flush();
        }
    }

    private void processarAutocomplete(HttpServletRequest request, HttpServletResponse response) throws IOException {
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        String termo = request.getParameter("termo");
        
        String limiteStr = request.getParameter("limite");
        String offsetStr = request.getParameter("offset");
        
        int limite = (limiteStr != null) ? Integer.parseInt(limiteStr) : 1000;
        int offset = (offsetStr != null) ? Integer.parseInt(offsetStr) : 0;

        try {
            String termoBusca = (termo != null) ? termo.trim() : "";
            // Agtawag iti DAO tapno mangala kadagiti transportadora nga aktibo
            List<Transportadora> lista = transportadoraDAO.listarItens("ATIVA", offset, limite, termoBusca, "razao_social", "ASC");
            response.getWriter().print(gson.toJson(lista));
        } catch (SQLException e) {
            System.err.println("Erro no autocomplete de transportadoras: " + e.getMessage());
            response.setStatus(500);
            response.getWriter().print("[]");
        }
    }
    
    private void processarListagemAjax(HttpServletRequest request, HttpServletResponse response) throws IOException {
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        PrintWriter out = response.getWriter();
        
        try {
            HttpSession session = request.getSession(false);
            Usuario usuarioLogado = (session != null) ? (Usuario) session.getAttribute("usuarioLogado") : null;
            
            if (usuarioLogado == null) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                return;
            }

            int idUnidadeAtiva = usuarioLogado.getUnidadeAtivaId() != null ? usuarioLogado.getUnidadeAtivaId() : 7;
            String action = request.getParameter("action");
            String termo = request.getParameter("termo") != null ? request.getParameter("termo").trim() : "";
            int pagina = Integer.parseInt(request.getParameter("pagina") != null ? request.getParameter("pagina") : "1");
            int limite = Integer.parseInt(request.getParameter("registrosPorPagina") != null ? request.getParameter("registrosPorPagina") : "30");
            String orderBy = request.getParameter("orderBy");
            String orderDir = request.getParameter("orderDir");
            
            int offset = (pagina - 1) * limite;
            
            List<Frete> lista;
            int total;
            LocalDate hoje = LocalDate.now();

            if ("buscaGeral".equals(action) && !termo.isEmpty()) {
                lista = freteDAO.listarPorTermoPaginado(termo, limite, offset, orderBy, orderDir, idUnidadeAtiva);
                total = freteDAO.contarTotalFretesPorTermo(termo, idUnidadeAtiva);
            } else {
                lista = freteDAO.listarFretesDoDiaPaginado(hoje, limite, offset, orderBy, orderDir, idUnidadeAtiva);
                total = freteDAO.contarTotalFretesDoDia(hoje, idUnidadeAtiva);
            }

            Map<String, Object> responseData = new HashMap<>();
            responseData.put("fretes", lista);
            responseData.put("totalRegistros", total);

            out.print(gson.toJson(responseData));
            out.flush();
        } catch (Exception e) {
            e.printStackTrace(); 
            response.setStatus(500);
            out.print(gson.toJson(Map.of("success", false, "message", e.getMessage())));
        } finally {
            if (out != null) out.close();
        }
    }

    @Override
    protected void doPut(HttpServletRequest request, HttpServletResponse response) 
            throws ServletException, IOException {
        
        HttpSession session = request.getSession(false); 
        Usuario usuarioLogado = (session != null) ? (Usuario) session.getAttribute("usuarioLogado") : null;
        
        // Exige estritamente permissão de EDITAR
        if (!checkWritePermission(usuarioLogado, "EDITAR")) {
            handleAccessDeniedAjax(response);
            return;
        }
        
        response.setContentType("application/json"); 
        response.setCharacterEncoding("UTF-8");
        PrintWriter out = response.getWriter();
        String ipCliente = obterIpCliente(request);
        
        try {
            String jsonFrete = getJsonPayload(request);
            Frete freteNovo = gson.fromJson(jsonFrete, Frete.class);
            
            freteNovo.setIdFilial(usuarioLogado.getUnidadeAtivaId() != null ? usuarioLogado.getUnidadeAtivaId() : 7);
            
            if (freteDAO.existeNfParaTransportadoraEdicao(freteNovo.getNotaFiscal(), freteNovo.getIdTransportadora(), freteNovo.getId())) {
                response.setStatus(HttpServletResponse.SC_CONFLICT); 
                out.print(gson.toJson(Map.of(
                    "success", false, 
                    "message", "Atenção: Já existe outro lançamento com a Nota Fiscal " + freteNovo.getNotaFiscal() + " para esta transportadora!"
                )));
                return; 
            }

            Frete freteAntigo = freteDAO.buscarPorIdComNomeTransportadora(freteNovo.getId());

            if (freteDAO.atualizar(freteNovo)) {
                Frete freteAtualizado = freteDAO.buscarPorIdComNomeTransportadora(freteNovo.getId());

                if (usuarioLogado != null) {
                    AuditoriaService.registrar(
                        Long.valueOf(usuarioLogado.getId()),
                        usuarioLogado.getUsername(),
                        "Fretes",
                        "EDITAR",
                        "fretes",
                        (long) freteNovo.getId(),
                        "Atualização de dados do frete - NF: " + freteNovo.getNotaFiscal(),
                        gson.toJson(freteAntigo),
                        gson.toJson(freteAtualizado),
                        ipCliente
                    );
                }

                response.setStatus(HttpServletResponse.SC_OK); 
                out.print(gson.toJson(Map.of("success", true, "message", "Frete atualizado com sucesso!", "frete", freteAtualizado)));
            }
        } catch (Exception e) {
            response.setStatus(500);
            out.print(gson.toJson(Map.of("success", false, "erro", e.getMessage())));
        } finally {
            out.flush();
        }
    }

    @Override
    protected void doDelete(HttpServletRequest request, HttpServletResponse response) throws ServletException, IOException {
        HttpSession session = request.getSession(false);
        Usuario usuarioLogado = (session != null) ? (Usuario) session.getAttribute("usuarioLogado") : null;
        
        // Exige estritamente permissão de EXCLUIR
        if (!checkWritePermission(usuarioLogado, "EXCLUIR")) {
            handleAccessDeniedAjax(response);
            return;
        }
        
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        String ipCliente = obterIpCliente(request);
        
        try {
            String idParam = request.getParameter("id"); 
            if (idParam == null) {
                response.setStatus(400);
                return;
            }

            int idFrete = Integer.parseInt(idParam);
            Frete freteExcluido = freteDAO.buscarPorIdComNomeTransportadora(idFrete);

            if (freteDAO.excluir(idFrete)) {
                String descricao = (freteExcluido != null) 
                    ? "Exclusão de frete - NF: " + freteExcluido.getNotaFiscal() + " | Transp: " + freteExcluido.getNomeTransportadora()
                    : "Exclusão de frete ID: " + idFrete;

                if (usuarioLogado != null) {
                    AuditoriaService.registrar(
                        Long.valueOf(usuarioLogado.getId()),
                        usuarioLogado.getUsername(),
                        "Fretes",
                        "EXCLUIR",
                        "fretes",
                        (long) idFrete,
                        descricao,
                        freteExcluido != null ? gson.toJson(freteExcluido) : "{}",
                        "{\"status\": \"Excluído\"}",
                        ipCliente
                    );
                }

                response.setStatus(HttpServletResponse.SC_OK); 
                response.getWriter().write(gson.toJson(Map.of("success", true, "message", "Frete excluído.")));
            }
        } catch (Exception e) {
            response.setStatus(500);
            response.getWriter().write(gson.toJson(Map.of("success", false, "erro", e.getMessage())));
        } finally {
            response.getWriter().flush();
        }
    }

    private String getJsonPayload(HttpServletRequest request) throws IOException {
        StringBuilder jsonPayload = new StringBuilder();
        try (BufferedReader reader = request.getReader()) {
            String line;
            while ((line = reader.readLine()) != null) jsonPayload.append(line);
        }
        return jsonPayload.toString();
    }
}
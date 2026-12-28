package controller;

import java.io.IOException;

import dao.AuditoriaDAO;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import model.Auditoria;
import model.Usuario;

@WebServlet("/LogoutServlet") // Mapeia este Servlet para a URL /LogoutServlet
public class LogoutServlet extends HttpServlet {
    private static final long serialVersionUID = 1L;

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response) throws ServletException, IOException {
        HttpSession session = request.getSession(false); // Obtém a sessão existente, não cria uma nova
        if (session != null) {
            Usuario usuarioLogado = (Usuario) session.getAttribute("usuarioLogado");
            if (usuarioLogado != null) {
                try {
                    Auditoria audit = new Auditoria();
                    audit.setUsuarioId(Long.valueOf(usuarioLogado.getId()));
                    audit.setUsuarioNome(usuarioLogado.getUsername());
                    audit.setModulo("usuarios");
                    audit.setAcao("LOGOUT");
                    audit.setEntidade("sessao");
                    audit.setRegistroId(Long.valueOf(usuarioLogado.getId()));
                    audit.setDescricao("Sessão encerrada no NexaCore.");
                    audit.setIpOrigem(obterIpCliente(request));
                    audit.setSucesso(true);
                    AuditoriaDAO.registrar(audit);
                } catch (Exception e) {
                    System.err.println("Erro ao registrar auditoria de logout no NexaCore: " + e.getMessage());
                }
            }
            session.invalidate(); // Invalida (encerra) a sessão
            System.out.println("Usuário deslogado. Sessão invalidada.");
        }
        // Redireciona para a página de login após o logout
        response.sendRedirect(request.getContextPath() + "/LoginServlet?message=logged_out");
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response) throws ServletException, IOException {
        doGet(request, response);
    }

    private String obterIpCliente(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}

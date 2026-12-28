package filters;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.annotation.WebFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import model.Usuario;

@WebFilter(filterName = "MaintenanceFilter", urlPatterns = {"/*"})
public class MaintenanceFilter implements Filter {

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        HttpServletRequest httpRequest = (HttpServletRequest) request;
        HttpServletResponse httpResponse = (HttpServletResponse) response;

        if (isMaintenanceMode()) {
            String requestURI = httpRequest.getRequestURI();
            String contextPath = httpRequest.getContextPath();
            HttpSession session = httpRequest.getSession(false);

            boolean isMaintenancePage = requestURI.endsWith("/maintenance.jsp");
            boolean isBackupPage = requestURI.endsWith("backup.jsp") || requestURI.endsWith("BackupServlet");
            boolean isAllowedBySession = isAllowedDuringMaintenance(session);

            if (!isMaintenancePage && !isBackupPage && !isAllowedBySession) {
                httpResponse.sendRedirect(contextPath + "/maintenance.jsp");
                return;
            }
        }

        chain.doFilter(request, response);
    }

    private boolean isAllowedDuringMaintenance(HttpSession session) {
        if (session == null) {
            return false;
        }

        Object usuarioObj = session.getAttribute("usuario");
        if (usuarioObj == null) {
            usuarioObj = session.getAttribute("usuarioLogado");
        }

        if (usuarioObj == null) {
            return false;
        }

        Object backupUserId = session.getAttribute("backupUserId");
        if (backupUserId != null && usuarioObj instanceof Usuario usuario) {
            return String.valueOf(usuario.getId()).equals(String.valueOf(backupUserId));
        }

        return true;
    }

    private boolean isMaintenanceMode() {
        InputStream in = Thread.currentThread()
                .getContextClassLoader()
                .getResourceAsStream("maintenance_mode");
        if (in == null) {
            return false;
        }

        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(in, StandardCharsets.UTF_8))) {
            String status = reader.readLine();
            return status != null && "true".equalsIgnoreCase(status.trim());
        } catch (IOException e) {
            System.err.println("Erro ao ler o arquivo de modo de manutenção no filtro: " + e.getMessage());
            return false;
        }
    }
}
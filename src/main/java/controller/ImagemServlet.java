package controller;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import util.AppConfig;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Path;
import java.nio.file.Paths;

@WebServlet("/api/imagens/*")
public class ImagemServlet extends HttpServlet {

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {

        // Pega o nome/caminho relativo após /api/imagens/
        String nomeArquivo = request.getPathInfo();

        if (nomeArquivo == null || nomeArquivo.equals("/")) {
            response.sendError(HttpServletResponse.SC_BAD_REQUEST, "Nome da imagem não informado.");
            return;
        }

        // Remove a barra inicial e padroniza barras
        if (nomeArquivo.startsWith("/")) {
            nomeArquivo = nomeArquivo.substring(1);
        }
        nomeArquivo = nomeArquivo.replace("\\", "/");

        Path baseDir = Paths.get(AppConfig.getUploadDir()).toAbsolutePath().normalize();
        Path arquivoPath = baseDir.resolve(nomeArquivo).normalize();

        // Impede path traversal (acesso fora da pasta de uploads)
        if (!arquivoPath.startsWith(baseDir)) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN, "Caminho inválido.");
            return;
        }

        File arquivo = arquivoPath.toFile();

        if (!arquivo.exists() || arquivo.isDirectory()) {
            response.sendError(HttpServletResponse.SC_NOT_FOUND, "Imagem não encontrada.");
            return;
        }

        // Define o tipo de conteúdo com base na extensão
        String mimeType = getServletContext().getMimeType(arquivo.getName());
        if (mimeType == null) {
            mimeType = "application/octet-stream";
        }
        response.setContentType(mimeType);
        response.setContentLengthLong(arquivo.length());

        // Escreve os bytes da imagem na resposta HTTP
        try (FileInputStream in = new FileInputStream(arquivo);
             OutputStream out = response.getOutputStream()) {

            byte[] buffer = new byte[4096];
            int bytesRead;
            while ((bytesRead = in.read(buffer)) != -1) {
                out.write(buffer, 0, bytesRead);
            }
        }
    }
}
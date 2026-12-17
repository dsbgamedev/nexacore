package controller;

import conexao.Conexao;
import dao.ConsultaFreteDAO;
import dto.FreteConsultaFiltro;
import model.Usuario;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

// Apache POI (Excel)
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.util.AreaReference;
import org.apache.poi.ss.util.CellReference;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFTable;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.openxmlformats.schemas.spreadsheetml.x2006.main.CTTableStyleInfo;

// iText 7 (PDF)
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

import java.io.IOException;
import java.io.OutputStream;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@WebServlet("/ExportFreteServlet")
public class ExportFreteServlet extends HttpServlet {
    private static final long serialVersionUID = 1L;
    private static final DeviceRgb HEADER_BG_COLOR = new DeviceRgb(220, 220, 220);

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response) throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");
        doGet(request, response);
    }

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response) throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");

        HttpSession session = request.getSession(false);
        if (session == null || session.getAttribute("usuarioLogado") == null) {
            if (!response.isCommitted()) response.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Sessão expirada.");
            return;
        }

        Usuario usuarioLogado = (Usuario) session.getAttribute("usuarioLogado");

        String format = request.getParameter("format");
        if (format == null || format.isEmpty()) {
            format = request.getParameter("exportType");
        }
        if (format == null || format.isEmpty()) {
            if (!response.isCommitted()) response.sendError(HttpServletResponse.SC_BAD_REQUEST, "Formato não especificado.");
            return;
        }

        // Monta o DTO de filtro exatamente como a tela de consulta faz
        FreteConsultaFiltro filtro = new FreteConsultaFiltro();
        if (usuarioLogado.getUnidadeAtivaId() != null) {
            filtro.setIdFilial(usuarioLogado.getUnidadeAtivaId());
        }

        String dataInicio = request.getParameter("dataInicio");
        String dataFim = request.getParameter("dataFim");
        String idTransportadoraStr = request.getParameter("transportadoraId");
        String termoPesquisa = request.getParameter("termoPesquisa");
        String campoPesquisa = request.getParameter("campoPesquisa");

        if (dataInicio != null && !dataInicio.trim().isEmpty()) filtro.setDataInicio(dataInicio);
        if (dataFim != null && !dataFim.trim().isEmpty()) filtro.setDataFim(dataFim);
        if (idTransportadoraStr != null && !idTransportadoraStr.trim().isEmpty() && !"0".equals(idTransportadoraStr)) {
            filtro.setIdTransportadora(Integer.parseInt(idTransportadoraStr));
        }
        if (termoPesquisa != null && !termoPesquisa.trim().isEmpty()) {
            filtro.setTermoPesquisa(termoPesquisa);
            filtro.setCampoPesquisa(campoPesquisa);
        }

        List<String> headers = Arrays.asList(
            "ID", "Unidade", "Data Cadastro", "Hora", "Nota Fiscal", "Transportadora",
            "Origem", "Destino", "Volume", "Peso Líquido", "Valor NF", "%", "Valor Frete", "Observação"
        );

        Connection conn = null;
        PreparedStatement stmt = null;
        ResultSet rs = null;

        try {
            conn = Conexao.conectar();
            conn.setAutoCommit(false); // Obrigatório para streaming no PostgreSQL

            ConsultaFreteDAO dao = new ConsultaFreteDAO();
            PreparedStatement[] stmtOut = new PreparedStatement[1];
            rs = dao.consultarResultSetParaExportacao(conn, filtro, stmtOut);
            stmt = stmtOut[0];

            if ("excel".equalsIgnoreCase(format)) {
                gerarExcel(response, rs, headers);
            } else if ("pdf".equalsIgnoreCase(format)) {
                gerarPdf(response, rs, headers);
            } else {
                if (!response.isCommitted()) response.sendError(HttpServletResponse.SC_BAD_REQUEST, "Formato inválido.");
            }

        } catch (Exception e) {
            System.err.println("Erro ao exportar fretes: " + e.getMessage());
            e.printStackTrace();
            if (!response.isCommitted()) {
                response.sendError(HttpServletResponse.SC_INTERNAL_SERVER_ERROR, "Erro ao gerar relatório de fretes.");
            }
        } finally {
            fecharRecursos(rs, stmt, conn);
        }
    }

    private void gerarExcel(HttpServletResponse response, ResultSet rs, List<String> headers) throws Exception {
        try (XSSFWorkbook workbook = new XSSFWorkbook()) {
            XSSFSheet sheet = workbook.createSheet("Fretes");

            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.size(); i++) {
                headerRow.createCell(i).setCellValue(headers.get(i));
            }

            int rowIndex = 1;
            while (rs.next()) {
                Row row = sheet.createRow(rowIndex++);
                Map<String, Object> itemMap = mapearLinha(rs);
                for (int j = 0; j < headers.size(); j++) {
                    String key = getPropertyKey(headers.get(j));
                    Object val = itemMap.get(key);
                    row.createCell(j).setCellValue(val != null ? val.toString() : "");
                }
            }

            if (rowIndex > 1) {
                AreaReference reference = workbook.getCreationHelper().createAreaReference(
                    new CellReference(0, 0),
                    new CellReference(rowIndex - 1, headers.size() - 1)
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

    private void gerarPdf(HttpServletResponse response, ResultSet rs, List<String> headers) throws Exception {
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
                if (h.equals("%")) columnWidths[i] = 0.8f;
                else if (h.equals("Transportadora") || h.equals("Origem") || h.equals("Destino")) columnWidths[i] = 2.2f;
                else if (h.equals("Observação")) columnWidths[i] = 2.0f;
                else columnWidths[i] = 1.3f;
            }

            final int CHUNK_SIZE = 1000;
            int processedRows = 0;
            Table table = criarTabelaPdf(headers, columnWidths, boldFont);

            while (rs.next()) {
                Map<String, Object> itemMap = mapearLinha(rs);
                for (int col = 0; col < headers.size(); col++) {
                    String key = getPropertyKey(headers.get(col));
                    Object val = itemMap.get(key);
                    String text = val != null ? val.toString() : "";
                    float fontSize = headers.get(col).equals("Observação") ? 7f : 8f;

                    table.addCell(new Cell()
                        .add(new Paragraph(text).setFont(defaultFont).setFontSize(fontSize))
                        .setTextAlignment(TextAlignment.LEFT)
                        .setVerticalAlignment(VerticalAlignment.MIDDLE)
                        .setPadding(2f));
                }

                processedRows++;
                if (processedRows % CHUNK_SIZE == 0) {
                    document.add(table);
                    table = criarTabelaPdf(headers, columnWidths, boldFont);
                }
            }

            if (table.getNumberOfRows() > 0) {
                document.add(table);
            }

            document.close();
        }
    }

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

    private Map<String, Object> mapearLinha(ResultSet rs) throws SQLException {
        Map<String, Object> map = new HashMap<>();
        SimpleDateFormat dateFormat = new SimpleDateFormat("dd/MM/yyyy");
        SimpleDateFormat timeFormat = new SimpleDateFormat("HH:mm:ss");

        java.sql.Date sqlDate = rs.getDate("data_lancamento");
        java.sql.Time sqlTime = rs.getTime("hora_lancamento");

        map.put("id", rs.getObject("id"));
        map.put("unidade", rs.getObject("id_filial"));
        map.put("dataCadastro", sqlDate != null ? dateFormat.format(sqlDate) : "");
        map.put("hora", sqlTime != null ? timeFormat.format(sqlTime) : "");
        map.put("notaFiscal", rs.getString("nota_fiscal"));
        map.put("transportadora", rs.getString("nome_transportadora") != null ? rs.getString("nome_transportadora") : "N/A");
        map.put("origem", rs.getString("nome_empresa"));
        map.put("destino", rs.getString("nome_cliente"));

        Double porcentagem = rs.getDouble("porcentagem_frete");
        map.put("porcentagemFrete", rs.wasNull() ? "0,00%" : String.format("%.2f%%", porcentagem));

        Double volume = rs.getDouble("volume");
        map.put("volume", rs.wasNull() ? "0" : String.valueOf(volume.intValue()));

        Double pesoLiquido = rs.getDouble("peso_liquido");
        map.put("pesoLiquido", rs.wasNull() ? "0,00 kg" : String.format("%.2f kg", pesoLiquido));

        Double valorNf = rs.getDouble("valor_nf");
        map.put("valorNf", rs.wasNull() ? "R$ 0,00" : String.format("R$ %.2f", valorNf));

        Double valorFrete = rs.getDouble("valor_frete");
        map.put("valorFrete", rs.wasNull() ? "R$ 0,00" : String.format("R$ %.2f", valorFrete));

        map.put("observacao", rs.getString("observacao"));
        return map;
    }

    private String getPropertyKey(String headerText) {
        switch (headerText) {
            case "ID": return "id";
            case "Unidade": return "unidade";
            case "Data Cadastro": return "dataCadastro";
            case "Hora": return "hora";
            case "Nota Fiscal": return "notaFiscal";
            case "Transportadora": return "transportadora";
            case "Origem": return "origem";
            case "Destino": return "destino";
            case "Volume": return "volume";
            case "Peso Líquido": return "pesoLiquido";
            case "Valor NF": return "valorNf";
            case "%": return "porcentagemFrete";
            case "Valor Frete": return "valorFrete";
            case "Observação": return "observacao";
            default: return headerText;
        }
    }

    private void fecharRecursos(ResultSet rs, PreparedStatement stmt, Connection conn) {
        try { if (rs != null) rs.close(); } catch (SQLException ignored) {}
        try { if (stmt != null) stmt.close(); } catch (SQLException ignored) {}
        try {
            if (conn != null) {
                if (!conn.getAutoCommit()) conn.setAutoCommit(true);
                conn.close();
            }
        } catch (SQLException ignored) {}
    }
}
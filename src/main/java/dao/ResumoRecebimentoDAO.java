package dao;

import conexao.Conexao;
import dto.ResumoRecebimentoDTO;
import util.RecebimentoUtil;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class ResumoRecebimentoDAO {

    public ResumoRecebimentoDTO buscarResumo(int idFilial, String tipo, String status, String busca, LocalDate dataFiltro) throws SQLException {
        return buscarResumo(idFilial, tipo, status, busca, null, dataFiltro, null, null);
    }

    public ResumoRecebimentoDTO buscarResumo(int idFilial, String tipo, String status, String busca, String direcao, LocalDate dataFiltro) throws SQLException {
        return buscarResumo(idFilial, tipo, status, busca, direcao, dataFiltro, null, null);
    }

    public ResumoRecebimentoDTO buscarResumo(
            int idFilial,
            String tipo,
            String status,
            String busca,
            String direcao,
            LocalDate dataFiltro,
            LocalDate dataInicio,
            LocalDate dataFim
    ) throws SQLException {
        LocalDate dataAlvo = (dataFiltro != null) ? dataFiltro : LocalDate.now();
        LocalDate inicioPeriodo = dataInicio;
        LocalDate fimPeriodo = dataFim;
        if (inicioPeriodo != null && fimPeriodo != null && inicioPeriodo.isAfter(fimPeriodo)) {
            LocalDate tmp = inicioPeriodo;
            inicioPeriodo = fimPeriodo;
            fimPeriodo = tmp;
        }

        ResumoRecebimentoDTO dto = new ResumoRecebimentoDTO();
        dto.setDataDiaria(dataAlvo.toString());

        StringBuilder whereBase = new StringBuilder("WHERE n.id_filial = ? ");
        List<Object> paramsBase = new ArrayList<>();
        paramsBase.add(idFilial);

        String tipoLimpo = RecebimentoUtil.trimToNull(tipo);
        if (tipoLimpo != null && !"TODOS".equalsIgnoreCase(tipoLimpo)) {
            whereBase.append("AND (t.codigo = ? OR UPPER(COALESCE(t.descricao, '')) = UPPER(?)) ");
            paramsBase.add(tipoLimpo);
            paramsBase.add(tipoLimpo);
        }

        String direcaoLimpa = RecebimentoUtil.trimToNull(direcao);
        if (direcaoLimpa != null && !"TODOS".equalsIgnoreCase(direcaoLimpa)) {
            whereBase.append("AND UPPER(COALESCE(n.direcao, t.direcao_padrao, '')) = ? ");
            paramsBase.add(direcaoLimpa.toUpperCase());
        }

        String statusLimpo = RecebimentoUtil.trimToNull(status);
        if (statusLimpo != null && !"TODOS".equalsIgnoreCase(statusLimpo)) {
            whereBase.append("AND s.codigo = ? ");
            paramsBase.add(statusLimpo);
        } else {
            whereBase.append("AND COALESCE(s.codigo, '') <> 'CANCELADO' ");
        }

        String buscaLimpa = RecebimentoUtil.trimToNull(busca);
        if (buscaLimpa != null) {
            whereBase.append("AND (LOWER(COALESCE(n.numero_nota, '')) LIKE ? " +
                         " OR LOWER(COALESCE(n.pedido_cross, '')) LIKE ? " +
                         " OR LOWER(COALESCE(n.parceiro_nome, '')) LIKE ? " +
                         " OR CAST(n.id AS TEXT) LIKE ?) ");
            String like = "%" + buscaLimpa.toLowerCase() + "%";
            paramsBase.add(like);
            paramsBase.add(like);
            paramsBase.add(like);
            paramsBase.add(like);
        }

        StringBuilder wherePeriodo = new StringBuilder(whereBase);
        List<Object> paramsPeriodo = new ArrayList<>(paramsBase);

        String exprData = "COALESCE(n.data_lancamento, n.data_recebida, n.data_emissao)";
        if (inicioPeriodo != null && fimPeriodo != null) {
            wherePeriodo.append("AND ").append(exprData).append(" BETWEEN ? AND ? ");
            paramsPeriodo.add(Date.valueOf(inicioPeriodo));
            paramsPeriodo.add(Date.valueOf(fimPeriodo));
        } else if (inicioPeriodo != null) {
            wherePeriodo.append("AND ").append(exprData).append(" >= ? ");
            paramsPeriodo.add(Date.valueOf(inicioPeriodo));
        } else if (fimPeriodo != null) {
            wherePeriodo.append("AND ").append(exprData).append(" <= ? ");
            paramsPeriodo.add(Date.valueOf(fimPeriodo));
        }

        String fromJoins =
                "FROM controle_recebimento_nota n " +
                "LEFT JOIN tipo_movimentacao_recebimento t ON t.id = n.id_tipo_movimentacao " +
                "LEFT JOIN status_recebimento s ON s.id = n.id_status_recebimento ";

        String sqlTotais =
                "SELECT " +
                "  COALESCE(SUM(CASE WHEN COALESCE(n.direcao, t.direcao_padrao, '') = 'RECEBIDA' THEN 1 ELSE 0 END), 0) AS qtd_recebidas, " +
                "  COALESCE(SUM(CASE WHEN COALESCE(n.direcao, t.direcao_padrao, '') = 'RECEBIDA' THEN n.valor_total ELSE 0 END), 0) AS valor_recebidas, " +
                "  COALESCE(SUM(CASE WHEN COALESCE(n.direcao, t.direcao_padrao, '') = 'EMITIDA' THEN 1 ELSE 0 END), 0) AS qtd_emitidas, " +
                "  COALESCE(SUM(CASE WHEN COALESCE(n.direcao, t.direcao_padrao, '') = 'EMITIDA' THEN n.valor_total ELSE 0 END), 0) AS valor_emitidas, " +
                "  COUNT(*) AS qtd_geral, " +
                "  COALESCE(SUM(n.valor_total), 0) AS valor_geral, " +
                "  COALESCE(SUM(CASE WHEN COALESCE(s.codigo, '') = 'PENDENTE' THEN 1 ELSE 0 END), 0) AS qtd_pendentes, " +
                "  COALESCE(SUM(CASE WHEN COALESCE(s.codigo, '') = 'PENDENTE' THEN n.valor_total ELSE 0 END), 0) AS valor_pendentes " +
                fromJoins +
                wherePeriodo;

        String sqlLinhasTotal =
                "SELECT COALESCE(t.descricao, t.codigo, 'OUTROS') AS tipo_movimentacao, " +
                "       COALESCE(n.direcao, t.direcao_padrao, 'RECEBIDA') AS direcao, " +
                "       COUNT(*) AS qtd_notas, " +
                "       COALESCE(SUM(n.qtd_itens), 0) AS qtd_itens, " +
                "       COALESCE(SUM(n.valor_total), 0) AS valor_total " +
                fromJoins +
                wherePeriodo +
                "GROUP BY COALESCE(t.descricao, t.codigo, 'OUTROS'), COALESCE(n.direcao, t.direcao_padrao, 'RECEBIDA') " +
                "ORDER BY COALESCE(n.direcao, t.direcao_padrao, 'RECEBIDA') DESC, COALESCE(t.descricao, t.codigo, 'OUTROS')";

        String sqlDiaFinal =
                "SELECT COALESCE(t.descricao, t.codigo, 'OUTROS') AS tipo_movimentacao, " +
                "       COALESCE(n.direcao, t.direcao_padrao, 'RECEBIDA') AS direcao, " +
                "       COUNT(*) AS qtd_notas, " +
                "       COALESCE(SUM(n.qtd_itens), 0) AS qtd_itens, " +
                "       COALESCE(SUM(n.valor_total), 0) AS valor_total " +
                fromJoins +
                whereBase +
                "AND " + exprData + " = ? " +
                "GROUP BY COALESCE(t.descricao, t.codigo, 'OUTROS'), COALESCE(n.direcao, t.direcao_padrao, 'RECEBIDA') " +
                "ORDER BY COALESCE(t.descricao, t.codigo, 'OUTROS')";

        try (Connection conn = Conexao.conectar()) {
            try (PreparedStatement ps = conn.prepareStatement(sqlTotais)) {
                bindParams(ps, paramsPeriodo);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) {
                        dto.setQtdRecebidas(rs.getInt("qtd_recebidas"));
                        dto.setValorRecebidas(rs.getBigDecimal("valor_recebidas"));
                        dto.setQtdEmitidas(rs.getInt("qtd_emitidas"));
                        dto.setValorEmitidas(rs.getBigDecimal("valor_emitidas"));
                        dto.setQtdGeral(rs.getInt("qtd_geral"));
                        dto.setValorGeral(rs.getBigDecimal("valor_geral"));
                        dto.setQtdPendentes(rs.getInt("qtd_pendentes"));
                        dto.setValorPendentes(rs.getBigDecimal("valor_pendentes"));
                    }
                }
            }

            List<ResumoRecebimentoDTO.LinhaResumo> listaTotal = new ArrayList<>();
            try (PreparedStatement ps = conn.prepareStatement(sqlLinhasTotal)) {
                bindParams(ps, paramsPeriodo);
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        ResumoRecebimentoDTO.LinhaResumo linha = new ResumoRecebimentoDTO.LinhaResumo();
                        linha.setTipoMovimentacao(rs.getString("tipo_movimentacao"));
                        linha.setDirecao(rs.getString("direcao"));
                        linha.setQtdNotas(rs.getInt("qtd_notas"));
                        linha.setQtdItens(rs.getBigDecimal("qtd_itens"));
                        linha.setValorTotal(rs.getBigDecimal("valor_total"));
                        listaTotal.add(linha);
                    }
                }
            }
            dto.setLinhasTotal(listaTotal);

            List<ResumoRecebimentoDTO.LinhaResumo> listaDia = new ArrayList<>();
            int qtdDia = 0;
            BigDecimal valorDia = BigDecimal.ZERO;

            try (PreparedStatement ps = conn.prepareStatement(sqlDiaFinal)) {
                List<Object> paramsDia = new ArrayList<>(paramsBase);
                paramsDia.add(Date.valueOf(dataAlvo));
                bindParams(ps, paramsDia);
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        ResumoRecebimentoDTO.LinhaResumo linha = new ResumoRecebimentoDTO.LinhaResumo();
                        linha.setTipoMovimentacao(rs.getString("tipo_movimentacao"));
                        linha.setDirecao(rs.getString("direcao"));
                        int qNotas = rs.getInt("qtd_notas");
                        BigDecimal vTotal = rs.getBigDecimal("valor_total");
                        linha.setQtdNotas(qNotas);
                        linha.setQtdItens(rs.getBigDecimal("qtd_itens"));
                        linha.setValorTotal(vTotal);
                        listaDia.add(linha);

                        qtdDia += qNotas;
                        if (vTotal != null) {
                            valorDia = valorDia.add(vTotal);
                        }
                    }
                }
            }
            dto.setLinhasDia(listaDia);
            dto.setQtdDia(qtdDia);
            dto.setValorDia(valorDia);
        }

        return dto;
    }

    private void bindParams(PreparedStatement ps, List<Object> params) throws SQLException {
        for (int i = 0; i < params.size(); i++) {
            ps.setObject(i + 1, params.get(i));
        }
    }
}
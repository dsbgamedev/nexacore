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
        LocalDate dataAlvo = (dataFiltro != null) ? dataFiltro : LocalDate.now();
        ResumoRecebimentoDTO dto = new ResumoRecebimentoDTO();
        dto.setDataDiaria(dataAlvo.toString());

        StringBuilder where = new StringBuilder("WHERE n.id_filial = ? ");
        List<Object> params = new ArrayList<>();
        params.add(idFilial);

        String tipoLimpo = RecebimentoUtil.trimToNull(tipo);
        if (tipoLimpo != null && !"TODOS".equalsIgnoreCase(tipoLimpo)) {
            where.append("AND n.tipo_movimentacao = ? ");
            params.add(tipoLimpo);
        }

        String statusLimpo = RecebimentoUtil.trimToNull(status);
        if (statusLimpo != null && !"TODOS".equalsIgnoreCase(statusLimpo)) {
            where.append("AND n.status_entrada = ? ");
            params.add(statusLimpo);
        }

        String buscaLimpa = RecebimentoUtil.trimToNull(busca);
        if (buscaLimpa != null) {
            where.append("AND (LOWER(COALESCE(n.numero_nota, '')) LIKE ? " +
                         " OR LOWER(COALESCE(n.pedido_cross, '')) LIKE ? " +
                         " OR LOWER(COALESCE(n.parceiro_nome, '')) LIKE ?) ");
            String like = "%" + buscaLimpa.toLowerCase() + "%";
            params.add(like);
            params.add(like);
            params.add(like);
        }

        String sqlTotais =
                "SELECT " +
                "  COALESCE(SUM(CASE WHEN COALESCE(n.direcao, '') = 'RECEBIDA' THEN 1 ELSE 0 END), 0) AS qtd_recebidas, " +
                "  COALESCE(SUM(CASE WHEN COALESCE(n.direcao, '') = 'RECEBIDA' THEN n.valor_total ELSE 0 END), 0) AS valor_recebidas, " +
                "  COALESCE(SUM(CASE WHEN COALESCE(n.direcao, '') = 'EMITIDA' THEN 1 ELSE 0 END), 0) AS qtd_emitidas, " +
                "  COALESCE(SUM(CASE WHEN COALESCE(n.direcao, '') = 'EMITIDA' THEN n.valor_total ELSE 0 END), 0) AS valor_emitidas, " +
                "  COUNT(*) AS qtd_geral, " +
                "  COALESCE(SUM(n.valor_total), 0) AS valor_geral, " +
                "  COALESCE(SUM(CASE WHEN n.status_entrada = 'PENDENTE' THEN 1 ELSE 0 END), 0) AS qtd_pendentes, " +
                "  COALESCE(SUM(CASE WHEN n.status_entrada = 'PENDENTE' THEN n.valor_total ELSE 0 END), 0) AS valor_pendentes " +
                "FROM controle_recebimento_nota n " +
                where;

        String sqlLinhasTotal =
                "SELECT COALESCE(n.tipo_movimentacao, 'OUTROS') AS tipo_movimentacao, " +
                "       COALESCE(n.direcao, 'RECEBIDA') AS direcao, " +
                "       COUNT(*) AS qtd_notas, " +
                "       COALESCE(SUM(n.qtd_itens), 0) AS qtd_itens, " +
                "       COALESCE(SUM(n.valor_total), 0) AS valor_total " +
                "FROM controle_recebimento_nota n " +
                where +
                "GROUP BY COALESCE(n.tipo_movimentacao, 'OUTROS'), COALESCE(n.direcao, 'RECEBIDA') " +
                "ORDER BY COALESCE(n.direcao, 'RECEBIDA') DESC, COALESCE(n.tipo_movimentacao, 'OUTROS')";

        String sqlLinhasDia =
                "SELECT COALESCE(n.tipo_movimentacao, 'OUTROS') AS tipo_movimentacao, " +
                "       COALESCE(n.direcao, 'RECEBIDA') AS direcao, " +
                "       COUNT(*) AS qtd_notas, " +
                "       COALESCE(SUM(n.qtd_itens), 0) AS qtd_itens, " +
                "       COALESCE(SUM(n.valor_total), 0) AS valor_total " +
                "FROM controle_recebimento_nota n " +
                where +
                "AND COALESCE(n.data_lancamento, n.data_recebida, n.data_emissao) = ? ";

        // Ajusta GROUP BY e ORDER BY antes do fechamento
        String sqlDiaFinal =
                "SELECT COALESCE(n.tipo_movimentacao, 'OUTROS') AS tipo_movimentacao, " +
                "       COALESCE(n.direcao, 'RECEBIDA') AS direcao, " +
                "       COUNT(*) AS qtd_notas, " +
                "       COALESCE(SUM(n.qtd_itens), 0) AS qtd_itens, " +
                "       COALESCE(SUM(n.valor_total), 0) AS valor_total " +
                "FROM controle_recebimento_nota n " +
                where +
                "AND COALESCE(n.data_lancamento, n.data_recebida, n.data_emissao) = ? " +
                "GROUP BY COALESCE(n.tipo_movimentacao, 'OUTROS'), COALESCE(n.direcao, 'RECEBIDA') " +
                "ORDER BY COALESCE(n.tipo_movimentacao, 'OUTROS')";

        try (Connection conn = Conexao.conectar()) {
            try (PreparedStatement ps = conn.prepareStatement(sqlTotais)) {
                bindParams(ps, params);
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
                bindParams(ps, params);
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
                List<Object> paramsDia = new ArrayList<>(params);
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
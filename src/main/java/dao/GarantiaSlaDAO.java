package dao;

import conexao.Conexao;
import model.GarantiaSla;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.List;

public class GarantiaSlaDAO {

    public List<GarantiaSla> listarAtivos() throws Exception {
        String sql = """
                SELECT id, codigo, descricao, cor_hex, badge_class, dias_limite, ordem, ativo
                FROM garantia_sla
                WHERE ativo = TRUE
                ORDER BY ordem ASC, id ASC
                """;

        List<GarantiaSla> lista = new ArrayList<>();
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {

            while (rs.next()) {
                GarantiaSla s = new GarantiaSla();
                s.setId(rs.getInt("id"));
                s.setCodigo(rs.getString("codigo"));
                s.setDescricao(rs.getString("descricao"));
                s.setCorHex(rs.getString("cor_hex"));
                s.setBadgeClass(rs.getString("badge_class"));

                int dias = rs.getInt("dias_limite");
                s.setDiasLimite(rs.wasNull() ? null : dias);

                int ord = rs.getInt("ordem");
                s.setOrdem(rs.wasNull() ? null : ord);

                s.setAtivo(rs.getBoolean("ativo"));
                lista.add(s);
            }
        }
        return lista;
    }
}

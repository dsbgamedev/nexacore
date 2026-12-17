// Função para alternar a visibilidade da senha
function mostrarSenha() {
    const inputSenha = document.getElementById("senha");
    const iconeSenha = document.getElementById("iconeSenha");

    if (!inputSenha || !iconeSenha) return;

    if (inputSenha.type === "password") {
        inputSenha.type = "text";
        iconeSenha.classList.replace("bi-eye", "bi-eye-slash");
    } else {
        inputSenha.type = "password";
        iconeSenha.classList.replace("bi-eye-slash", "bi-eye");
    }
}

// Intercepta o envio do formulário para processar via AJAX/JSON com o LoginServlet
document.addEventListener("DOMContentLoaded", () => {
    const formLogin = document.getElementById("formLogin");
    const inputUsuario = document.getElementById("usuario");
    const inputSenha = document.getElementById("senha");
    const alertContainer = document.getElementById("alertContainer");

    if (inputUsuario) {
        inputUsuario.addEventListener("keydown", function(event) {
            if (event.key === "Enter") {
                event.preventDefault();
                if (inputSenha) {
                    inputSenha.focus();
                }
            }
        });
    }

    if (inputSenha && formLogin) {
        inputSenha.addEventListener("keydown", function(event) {
            if (event.key === "Enter") {
                event.preventDefault();
                if (typeof formLogin.requestSubmit === "function") {
                    formLogin.requestSubmit();
                } else {
                    formLogin.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
                }
            }
        });
    }

    if (formLogin) {
        formLogin.addEventListener("submit", async function(event) {
            event.preventDefault(); // Evita o recarregamento padrão da página

            const usuario = inputUsuario ? inputUsuario.value.trim() : "";
            const senha = inputSenha ? inputSenha.value : "";

            try {
                const response = await fetch(formLogin.action, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "X-Requested-With": "XMLHttpRequest"
                    },
                    body: JSON.stringify({ usuario, senha })
                });

                const resultado = await response.json();

                if (resultado.success) {
                    // Redireciona para o menu retornado pelo Servlet
                    window.location.href = resultado.redirect;
                } else if (alertContainer) {
                    // Exibe a mensagem de erro dinamicamente na tela
                    alertContainer.innerHTML = `
                        <div class="alert alert-danger login-alert" role="alert">
                            <i class="bi bi-exclamation-circle-fill me-2"></i> ${resultado.message}
                        </div>
                    `;
                }
            } catch (error) {
                console.error("Erro na requisição de login:", error);
                if (alertContainer) {
                    alertContainer.innerHTML = `
                        <div class="alert alert-danger login-alert" role="alert">
                            <i class="bi bi-exclamation-circle-fill me-2"></i> Ocorreu um erro de comunicação com o servidor.
                        </div>
                    `;
                }
            }
        });
    }
});
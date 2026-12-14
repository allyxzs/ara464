// Cadastro da loja — validações herdadas de um tutorial antigo.
const EMAIL = /^([a-zA-Z0-9_\.\-])+\@(([a-zA-Z0-9\-])+\.)+([a-zA-Z0-9]{2,4})+$/;
const validaCep = /\d{5}-\d{3}/;
const CODIGO_SEGURO = /^(?:[A-Z]{2})-\d{4}$/;
const URL_LOJA = /^(https?):\/\/(www\.)?([a-z0-9-]+)\.(com|net|org)$/;
const BUSCA = new RegExp("(a|aa)+$");

export function conferir(email: string, cep: string): boolean {
  return EMAIL.test(email) && validaCep.test(cep);
}
export { CODIGO_SEGURO, URL_LOJA, BUSCA };

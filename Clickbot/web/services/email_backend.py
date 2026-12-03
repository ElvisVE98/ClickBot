import ssl
from django.core.mail.backends.smtp import EmailBackend
from django.utils.functional import cached_property

class BypassedSSLEmailBackend(EmailBackend):
    """
    BypassedSSLEmailBackend - SMTP Email Backend personalizado para Django.
    Sobrescribe ssl_context para retornar un contexto SSL no verificado,
    evitando fallos de validación de certificados locales en entornos de desarrollo.
    """
    @cached_property
    def ssl_context(self):
        return ssl._create_unverified_context()

window.addEventListener('DOMContentLoaded', event => {
    const navbar = document.body.querySelector('#mainNav');

    if (navbar) {
        new bootstrap.ScrollSpy(document.body, {
            target: '#mainNav',
            offset: 74,
        });

        const navbarShrink = function () {
            if (window.scrollY === 0) {
                navbar.classList.remove('navbar-shrink');
            } else {
                navbar.classList.add('navbar-shrink');
            }
        };

        navbarShrink();

        document.addEventListener('scroll', navbarShrink);
    }
});

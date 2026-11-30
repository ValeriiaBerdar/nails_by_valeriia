const demoEmail = 'demo@example.com';
const demoPassword = 'Demo123!';

function enterCredentials(password) {
  cy.get('input[name="email"]').type(demoEmail);
  cy.get('input[name="password"]').type(password, { log: false });
  cy.contains('button', 'Увійти').click();
}

describe('Nails by Valeriia', () => {
  beforeEach(() => {
    cy.visit('/');
  });

  it('переходить із головної сторінки до послуг і галереї', () => {
    cy.get('main h1').should('have.text', 'Краса починається з деталей');
    cy.contains('nav a', 'Послуги').click();
    cy.location('hash').should('eq', '#/services');
    cy.contains('main', 'Укріплення нігтів').should('be.visible');

    cy.contains('nav a', 'Галерея').click();
    cy.location('hash').should('eq', '#/gallery');
    cy.get('main img').should('have.length', 8).each(($photo) => {
      cy.wrap($photo).should(($image) => {
        expect($image[0].naturalWidth).to.be.greaterThan(0);
      });
    });
  });

  it('пропонує гостю увійти перед створенням запису', () => {
    cy.contains('a', 'Записатися онлайн').click();
    cy.location('hash').should('eq', '#/booking');
    cy.contains('main a', 'увійти в кабінет').click();
    cy.location('hash').should('eq', '#/login');
    cy.contains('main h1', 'Вхід до кабінету').should('be.visible');
  });

  it('показує повідомлення після введення неправильного пароля', () => {
    cy.intercept('POST', '/api/auth/login').as('login');
    cy.contains('nav a', 'Вхід').click();
    enterCredentials('incorrect-password');

    cy.wait('@login').its('response.statusCode').should('eq', 401);
    cy.get('main [role="alert"]').should('contain.text', 'Неправильна пошта або пароль.');
    cy.contains('button', 'Увійти').should('be.enabled');
  });

  it('підтверджує запис і повідомляє про повторний вибір зайнятого часу', () => {
    cy.intercept('POST', '/api/auth/login').as('login');
    cy.intercept('POST', '/api/bookings').as('booking');
    cy.contains('nav a', 'Вхід').click();
    enterCredentials(demoPassword);

    cy.wait('@login').then(({ response }) => {
      expect(response.statusCode).to.equal(200);
      return cy.request({
        url: '/api/bookings',
        headers: { Authorization: 'Bearer ' + response.body.token },
      });
    }).then(({ body: bookings }) => {
      const date = new Date();
      date.setDate(date.getDate() + 2);
      let day = date.toISOString().slice(0, 10);
      while (bookings.some((item) => item.date === day && item.time === '14:00')) {
        date.setDate(date.getDate() + 1);
        day = date.toISOString().slice(0, 10);
      }

      cy.contains('main a', 'Перейти до запису').click();
      cy.location('hash').should('eq', '#/booking');
      cy.contains('main', 'Ви увійшли як Тестова клієнтка.').should('be.visible');

      function submitBooking() {
        cy.get('select[name="serviceId"]').select('manicure');
        cy.get('input[name="date"]').type(day);
        cy.get('select[name="time"]').select('14:00');
        cy.get('input[name="name"]').type('Олена Тест');
        cy.get('input[name="phone"]').type('+380000000000');
        cy.contains('button', 'Підтвердити запис').click();
      }

      submitBooking();
      cy.wait('@booking').its('response.statusCode').should('eq', 201);
      cy.get('main [role="status"]')
        .should('contain.text', 'Запис успішно створено!')
        .and('contain.text', 'Послуга: Манікюр')
        .and('contain.text', day);

      submitBooking();
      cy.wait('@booking').its('response.statusCode').should('eq', 409);
      cy.get('main [role="alert"]').should('contain.text', 'Цей час уже зайнятий.');
    });
  });
});

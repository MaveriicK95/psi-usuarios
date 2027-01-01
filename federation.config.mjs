import {
  withNativeFederation,
  fromPackageJson,
} from '@angular-architects/native-federation/config';

export default withNativeFederation({
  name: 'psi-usuarios',

  exposes: {
    './routes': './src/app/usuarios.routes.ts',
    './roles': './src/app/roles/roles.routes.ts',
    './pacientes': './src/app/pacientes/pacientes.routes.ts',
    './mi-espacio': './src/app/mi-espacio/mi-espacio.routes.ts',
    './perfil': './src/app/perfil/perfil.routes.ts',
  },

  //shareScope: autoShareScope({level: 'minor'}),

  shared: fromPackageJson().patch(['@angular/*'], { includeSecondaries: { keepAll: true } }),

  //sharedMappings: mappingsFromWorkspace({ singleton: true }).filter(['@my-org/*']).get(),

  // Los schematics son herramientas de Node, no codigo del navegador.
  skip: [
    /^@angular\/(cdk|material)\/schematics/,
    'rxjs/ajax',
    'rxjs/fetch',
    'rxjs/testing',
    'rxjs/webSocket',
  ],

  // Please read our docs about configuring native federation:
  // https://native-federation.com/docs/v4/angular-adapter/configuration/

  features: {
    denseChunking: true,
    denseExternals: true,
    strictImports: false,
  },
});
